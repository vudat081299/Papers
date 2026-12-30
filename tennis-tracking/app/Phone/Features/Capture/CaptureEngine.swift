@preconcurrency import AVFoundation
import CoreImage
import TennisCore
import UIKit

struct Snapshot: @unchecked Sendable {
    let image: CGImage
    /// Host time of the frame, the clock of `frames.tfrm`.
    let time: Double
}

enum CaptureFailure: Error, Equatable {
    case noCamera, noMicrophone, noFormat, notRunning

    var message: String {
        switch self {
        case .noCamera: return "Không mở được camera sau của máy."
        case .noMicrophone: return "Không mở được micro. App cần tiếng vỗ tay để khớp giờ với Watch."
        case .noFormat: return "Camera này không quay được 1080p, 60 hình/giây."
        case .notRunning: return "Camera chưa sẵn sàng. Hãy đợi vài giây rồi thử lại."
        }
    }
}

/// Camera and microphone. Set-up runs on `control`, everything that touches frames on `media`;
/// each stored property belongs to one of the two queues.
final class CaptureEngine: NSObject, @unchecked Sendable {
    enum Event: Sendable {
        case dropped(Int)
        case interrupted(CameraPause)
        /// Pictures arrive again after an interruption.
        case resumed
        /// Seconds of the film kept so far, while the rests are left out. `nil`: from now on everything is kept.
        case kept(Double?)
        /// About twice a second while the app looks or listens for something.
        case sensed(SenseReport)
        /// The camera itself failed; starting it again may help.
        case cameraFailed
        /// No file can be written any more, perhaps because the disk is full.
        case writerFailed(isFull: Bool)
    }

    /// Of the film and of every still, see `format(of:)`.
    static let pictureSize = (width: 1920, height: 1080)

    /// Some phones have the lens but film with it at 30 frames a second only.
    static let hasUltraWide = AVCaptureDevice.default(.builtInUltraWideCamera, for: .video, position: .back).flatMap(format(of:)) != nil

    let session = AVCaptureSession()
    private let control = DispatchQueue(label: "capture.control")
    private let media = DispatchQueue(label: "capture.media", qos: .userInitiated)
    private let videoOutput = AVCaptureVideoDataOutput()
    private let audioOutput = AVCaptureAudioDataOutput()
    private let onEvent: @Sendable (Event) -> Void
    private let pictures = CIContext(options: [.cacheIntermediates: false])

    // control
    private var device: AVCaptureDevice?
    private var observers: [NSObjectProtocol] = []
    /// The player paused. The end of a call, a cooler phone, the app in front again: many things start the camera, and none of them may now.
    private var isHeld = false
    /// Where the focus was locked. Nobody promises that it is still there after the camera was off.
    private var lockedLens: Float?
    private var framesPerSecond = 60

    // media
    private struct Run {
        var folder: URL
        /// `nil` while the camera is away and its file had to be closed.
        var recorder: (any FilmWriter)?
        var options: CaptureOptions
        /// Files whose end is missing.
        var broken: [Int] = []
        /// Frames dropped and kept in files already closed.
        var dropped = 0
        var frames = 0
        /// Seconds kept in files already closed, and what the screen was told last.
        var kept = 0.0
        var keptTold = 0.0
        /// Since when a block of a trial runs.
        var blockStart: Double?
        var clock: ClockAnchor
    }

    private var run: Run?
    /// What the host clock missed while the phone slept.
    private var shift = 0.0
    /// Why the camera cannot deliver: from an interruption until the next `start()`.
    private var away: CameraPause?
    private var isInterrupted = false
    /// Host time of the last frame the recorder took, or of the last attempt to get one.
    private var lastWritten = 0.0
    private let closes = DispatchGroup()
    /// No new file for this recording.
    private var hasGivenUp = false
    private lazy var senses = CourtSenses(queue: media) { [weak self] in self?.take($0) }
    private var board = SenseBoard(CaptureOptions())
    private var options = CaptureOptions()
    /// Begins with the first picture after the camera was away.
    private var pace: CameraPace?
    /// The camera takes the few pictures of an empty court. Only while filming.
    private var isSlow = false
    private var waiting: [CheckedContinuation<Snapshot, Error>] = []

    init(onEvent: @escaping @Sendable (Event) -> Void) {
        self.onEvent = onEvent
        super.init()
        let center = NotificationCenter.default
        observers = [
            center.addObserver(forName: AVCaptureSession.wasInterruptedNotification, object: session, queue: nil) { [weak self] note in
                let reason = (note.userInfo?[AVCaptureSessionInterruptionReasonKey] as? Int).flatMap(AVCaptureSession.InterruptionReason.init(rawValue:))
                Log.note(.capture, "interrupted, reason \(reason?.rawValue ?? 0)")
                self?.pause(Self.pause(for: reason))
            },
            center.addObserver(forName: AVCaptureSession.interruptionEndedNotification, object: session, queue: nil) { [weak self] _ in
                Log.note(.capture, "interruption ended")
                Task { await self?.start() }
            },
            center.addObserver(forName: AVCaptureSession.runtimeErrorNotification, object: session, queue: nil) { [weak self] note in
                let error = note.userInfo?[AVCaptureSessionErrorKey] as? Error
                Log.fail(.capture, "camera", error)
                self?.media.async {
                    if self?.away != .player { self?.away = .unknown }
                    self?.isInterrupted = true
                }
                onEvent(.cameraFailed)
            },
            // The pictures that wait take most of the memory.
            center.addObserver(forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: nil) { [weak self] _ in self?.flush() },
        ]
    }

    deinit { observers.forEach(NotificationCenter.default.removeObserver) }

    private static func pause(for reason: AVCaptureSession.InterruptionReason?) -> CameraPause {
        switch reason {
        case .videoDeviceNotAvailableInBackground: return .background
        case .audioDeviceInUseByAnotherClient: return .call
        case .videoDeviceInUseByAnotherClient, .videoDeviceNotAvailableWithMultipleForegroundApps: return .otherApp
        case .videoDeviceNotAvailableDueToSystemPressure: return .heat
        default: return .unknown
        }
    }

    // MARK: Set-up

    func configure(lens: CameraLens) async throws -> AVCaptureDevice {
        try await onControl { try self.setUp(lens: lens) }
    }

    func start() async {
        await withCheckedContinuation { continuation in
            control.async {
                guard !self.isHeld else { return continuation.resume() }
                if !self.session.isRunning {
                    self.session.startRunning()
                    self.findFocusAgain()
                }
                self.media.async {
                    self.away = nil
                    self.lastWritten = Self.hostTime()
                    if let run = self.run {
                        self.shift = run.clock.shift(unix: Date().timeIntervalSince1970, uptime: Self.hostTime())
                        if self.shift > 0 { Log.note(.capture, "host clock stood still for \(self.shift) s") }
                    }
                    continuation.resume()
                }
            }
        }
    }

    func halt() {
        control.async { if self.session.isRunning { self.session.stopRunning() } }
        media.async { self.failSnapshots() }
    }

    /// The player's pause: the file is closed and the camera is off until `goOn()`. Returns once the film can be looked at.
    func hold() async {
        await withCheckedContinuation { continuation in
            control.async {
                self.isHeld = true
                self.media.async {
                    self.away = .player
                    self.isInterrupted = true
                    self.endPace()
                    self.failSnapshots()
                    if let recorder = self.run?.recorder {
                        self.run?.recorder = nil
                        self.close(recorder)
                    }
                    self.closes.notify(queue: self.media) { continuation.resume() }
                }
                if self.session.isRunning { self.session.stopRunning() }
            }
        }
    }

    /// Returns before the first picture; `resumed` tells of that one.
    func goOn() async {
        control.async { self.isHeld = false }
        await start()
    }

    /// No pictures for a while; the recording stays open and `start()` goes on with it.
    func pause(_ reason: CameraPause) {
        media.async {
            guard self.away != .player else { return }
            // Pictures already on their way must neither count as filming again nor open a file, which the background refuses.
            self.away = CameraPause.reason(now: self.away, new: reason)
            self.isInterrupted = true
            self.endPace()
            self.failSnapshots()
            // Before the file is closed: that takes a while, and "filming again" must not overtake it.
            self.onEvent(.interrupted(reason))
            guard let recorder = self.run?.recorder else { return }
            if reason.closesFile {
                self.run?.recorder = nil
                self.close(recorder)
            } else {
                do { try recorder.pause() } catch { Log.fail(.writer, "save frame times", error) }
            }
        }
    }

    /// Whatever waits goes into the file whole.
    private func flush() {
        media.async {
            guard let recorder = self.run?.recorder else { return }
            Log.note(.writer, "memory is short, the film is written out")
            do { try recorder.pause() } catch { Log.fail(.writer, "write out the film", error) }
        }
    }

    /// Every file that was to be closed is closed.
    func whenClosed() async {
        await withCheckedContinuation { continuation in
            media.async { self.closes.notify(queue: self.media) { continuation.resume() } }
        }
    }

    static func hostTime() -> Double { CMClockGetTime(CMClockGetHostTimeClock()).seconds }

    /// Now, on the clock of `frames.tfrm`.
    func now() -> Double { media.sync { Self.hostTime() + shift } }

    /// Seconds since the camera last delivered a frame that was taken; none are missed while nobody has started it.
    func silence() -> Double { media.sync { away == nil ? Self.hostTime() - lastWritten : 0 } }

    private func setUp(lens: CameraLens) throws -> AVCaptureDevice {
        guard let camera = AVCaptureDevice.default(lens == .wide ? .builtInWideAngleCamera : .builtInUltraWideCamera, for: .video, position: .back) else { throw CaptureFailure.noCamera }
        guard let microphone = AVCaptureDevice.default(for: .audio) else { throw CaptureFailure.noMicrophone }
        guard let format = Self.format(of: camera) else { throw CaptureFailure.noFormat }
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.sessionPreset = .inputPriority
        session.automaticallyConfiguresCaptureDeviceForWideColor = false
        session.inputs.forEach(session.removeInput)
        let cameraInput = try AVCaptureDeviceInput(device: camera)
        let microphoneInput = try AVCaptureDeviceInput(device: microphone)
        guard session.canAddInput(cameraInput) else { throw CaptureFailure.noCamera }
        session.addInput(cameraInput)
        guard session.canAddInput(microphoneInput) else { throw CaptureFailure.noMicrophone }
        session.addInput(microphoneInput)
        if session.outputs.isEmpty {
            videoOutput.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]
            videoOutput.alwaysDiscardsLateVideoFrames = false
            videoOutput.setSampleBufferDelegate(self, queue: media)
            audioOutput.setSampleBufferDelegate(self, queue: media)
            guard session.canAddOutput(videoOutput), session.canAddOutput(audioOutput) else { throw CaptureFailure.noCamera }
            session.addOutput(videoOutput)
            session.addOutput(audioOutput)
        }
        // Stabilisation moves the picture, which would shift the calibrated lines.
        videoOutput.connection(with: .video)?.preferredVideoStabilizationMode = .off

        try camera.lockForConfiguration()
        defer { camera.unlockForConfiguration() }
        camera.activeFormat = format
        camera.setFrameRate(framesPerSecond)
        camera.videoZoomFactor = 1
        Self.setAutomatic(camera)
        lockedLens = nil
        device = camera
        return camera
    }

    private static func format(of camera: AVCaptureDevice) -> AVCaptureDevice.Format? {
        camera.formats.filter { format in
            let size = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
            return Int(size.width) == pictureSize.width && Int(size.height) == pictureSize.height
                && CMFormatDescriptionGetMediaSubType(format.formatDescription) == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
                && format.videoSupportedFrameRateRanges.contains { $0.minFrameRate <= 60 && $0.maxFrameRate >= 60 }
        }
        // Formats made for slow motion read fewer pixels and see a narrower field.
        .max { a, b in
            if a.videoFieldOfView != b.videoFieldOfView { return a.videoFieldOfView < b.videoFieldOfView }
            return fastest(a) > fastest(b)
        }
    }

    private static func fastest(_ format: AVCaptureDevice.Format) -> Double {
        format.videoSupportedFrameRateRanges.map(\.maxFrameRate).max() ?? 0
    }

    private static func setAutomatic(_ camera: AVCaptureDevice) {
        if camera.isFocusModeSupported(.continuousAutoFocus) { camera.focusMode = .continuousAutoFocus }
        if camera.isExposureModeSupported(.continuousAutoExposure) { camera.exposureMode = .continuousAutoExposure }
        if camera.isWhiteBalanceModeSupported(.continuousAutoWhiteBalance) { camera.whiteBalanceMode = .continuousAutoWhiteBalance }
    }

    /// Focus only: refocusing changes the scale of the picture. Light and colour change over an hour outdoors, so they stay
    /// automatic, within the longest exposure set in `configure`. Zoom never moves after `configure`.
    /// `position`: where the focus was locked at another time; `nil` where it is now. Returns where it is locked.
    @discardableResult
    func setLocked(_ locked: Bool, at position: Float? = nil) async throws -> Float? {
        try await onControl {
            guard let camera = self.device else { throw CaptureFailure.notRunning }
            try camera.lockForConfiguration()
            defer { camera.unlockForConfiguration() }
            guard locked else {
                self.lockedLens = nil
                Self.setAutomatic(camera)
                return nil
            }
            if let position, camera.isLockingFocusWithCustomLensPositionSupported {
                camera.setFocusModeLocked(lensPosition: position, completionHandler: nil)
                self.lockedLens = position
            } else {
                if camera.isFocusModeSupported(.locked) { camera.focusMode = .locked }
                self.lockedLens = camera.lensPosition
            }
            return self.lockedLens
        }
    }

    private func findFocusAgain() {
        guard let camera = device, let lockedLens, camera.focusMode != .locked || abs(camera.lensPosition - lockedLens) > 0.001 else { return }
        do {
            try camera.lockForConfiguration()
            defer { camera.unlockForConfiguration() }
            if camera.isLockingFocusWithCustomLensPositionSupported {
                camera.setFocusModeLocked(lensPosition: lockedLens, completionHandler: nil)
            } else if camera.isFocusModeSupported(.locked) {
                camera.focusMode = .locked
            }
        } catch {
            Log.fail(.capture, "lock the focus again", error)
        }
    }

    /// Before Start: a change counts at once.
    func use(_ options: CaptureOptions) {
        setFrameRate(options.framesPerSecond)
        media.async { self.lookAndListen(options) }
    }

    func use(_ calibration: CalibrationRecord?) { media.async { self.senses.use(calibration) } }

    private func lookAndListen(_ options: CaptureOptions) {
        self.options = options
        senses.use(options)
        board = SenseBoard(options)
        pace = nil
    }

    private func setFrameRate(_ framesPerSecond: Int) {
        control.async {
            self.framesPerSecond = framesPerSecond
            self.applyFrameRate()
        }
    }

    /// On `control`. Tries until it works: a camera that stays slow would lose a play.
    private func applyFrameRate() {
        guard let camera = device else { return }
        let wanted = framesPerSecond
        do {
            try camera.lockForConfiguration()
            defer { camera.unlockForConfiguration() }
            camera.setFrameRate(wanted)
        } catch {
            Log.fail(.capture, "change to \(wanted) pictures a second", error)
            control.asyncAfter(deadline: .now() + 0.5) { if self.framesPerSecond == wanted { self.applyFrameRate() } }
        }
    }

    /// 0° or 180°, so a phone lying on either side records an upright picture.
    func setRotation(_ angle: CGFloat) {
        control.async {
            guard let connection = self.videoOutput.connection(with: .video), connection.isVideoRotationAngleSupported(angle) else { return }
            connection.videoRotationAngle = angle
        }
    }

    private func onControl<T>(_ work: @escaping () throws -> T) async throws -> T {
        try await withCheckedThrowingContinuation { continuation in
            control.async { continuation.resume(with: Result(catching: work)) }
        }
    }

    // MARK: Recording

    func snapshot() async throws -> Snapshot {
        guard session.isRunning else { throw CaptureFailure.notRunning }
        return try await withCheckedThrowingContinuation { continuation in
            media.async { self.waiting.append(continuation) }
        }
    }

    /// In a folder that already holds a film, the new one gets the next free name. `clock`: the one of the session's first film;
    /// `shift`: what the host clock has missed since then.
    func startRecording(in folder: URL, clock: ClockAnchor, shift: Double, options: CaptureOptions) async throws {
        setFrameRate(options.framesPerSecond)
        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
            media.async {
                self.hasGivenUp = false
                self.shift = shift
                self.lastWritten = Self.hostTime()
                self.lookAndListen(options)
                continuation.resume(with: Result {
                    self.run = Run(folder: folder, options: options, clock: clock)
                    do { try self.startPart() } catch {
                        self.run = nil
                        throw error
                    }
                    self.isInterrupted = self.away != nil
                    if let away = self.away { self.onEvent(.interrupted(away)) }
                })
            }
        }
    }

    func stopRecording() async throws -> RecordingResult {
        // The camera may be started for another session afterwards.
        control.async { self.isHeld = false }
        let run: Run = try await withCheckedThrowingContinuation { continuation in
            media.async {
                guard let run = self.run else { return continuation.resume(throwing: CaptureFailure.notRunning) }
                self.hasGivenUp = true
                self.endPace()
                self.run?.recorder = nil
                if let recorder = run.recorder { self.close(recorder) }
                // An earlier file may still be closing, after the app was left for instance.
                self.closes.notify(queue: self.media) {
                    continuation.resume(returning: self.run ?? run)
                    self.run = nil
                    self.shift = 0
                }
            }
        }
        for part in run.broken { await VideoParts.cut(part, in: run.folder, seconds: MovieRecorder.playableSeconds) }
        return RecordingResult(dropped: run.dropped, frames: run.frames, isWhole: run.broken.isEmpty)
    }

    /// On `media`. `then` runs once the file is closed, well or not.
    private func close(_ recorder: any FilmWriter, then: @escaping @Sendable () -> Void = {}) {
        closes.enter()
        let (part, dropped) = (recorder.part, recorder.dropped)
        run?.dropped += dropped
        recorder.finish { error in
            self.media.async {
                // Pictures that still waited are in the file only now.
                self.run?.dropped += recorder.dropped - dropped
                self.run?.frames += recorder.frameCount
                self.run?.kept += recorder.keptSeconds ?? 0
                if let error, error as? MovieRecorder.Failure != .noFrames { self.run?.broken.append(part) }
                if let error { Log.fail(.writer, "close part \(part)", error) } else { Log.note(.writer, "part \(part) closed") }
                then()
                self.closes.leave()
            }
        }
    }

    /// The system can take the encoder away. What is written stays, and the film goes on in a new file.
    private func replaceRecorder(after error: Error) {
        guard let old = run?.recorder else { return }
        Log.fail(.writer, "write part \(old.part)", error)
        run?.recorder = nil
        // A file that never took a picture means the next one will not either.
        let isFull = isDiskFull(error) || (error as? AVError)?.code == .diskFull
        var mayGoOn = old.frameCount > 0 && !isFull
        if !mayGoOn, !isFull, run?.options.thinsFilm == true {
            // Filming everything is still better than nothing.
            keepEverything()
            mayGoOn = true
        }
        let isOver = !mayGoOn
        close(old) { if isOver { self.onEvent(.writerFailed(isFull: isFull)) } }
        if mayGoOn { openRecorder() } else { hasGivenUp = true }
    }

    private func openRecorder() {
        do {
            try startPart()
        } catch {
            Log.fail(.writer, "start another part", error)
            // Otherwise every following frame would try again.
            hasGivenUp = true
            onEvent(.writerFailed(isFull: isDiskFull(error)))
        }
    }

    private func startPart() throws {
        guard let run else { return }
        let recorder = try makeRecorder(run)
        recorder.setBlock(since: run.blockStart)
        self.run?.recorder = recorder
        Log.note(.writer, "part \(recorder.part) started")
    }

    private func makeRecorder(_ run: Run) throws -> any FilmWriter {
        if run.options.thinsFilm {
            do { return try PlayRecorder(folder: run.folder, options: run.options, queue: media) } catch { Log.fail(.writer, "leave out the rests", error) }
            keepEverything()
        }
        return try MovieRecorder(folder: run.folder, framesPerSecond: run.options.framesPerSecond)
    }

    private func keepEverything() {
        run?.options.thinsRests = false
        onEvent(.kept(nil))
    }

    /// Pictures of a trial block are kept whatever is heard. `nil`: the block is over.
    func setBlock(since start: Double?) {
        media.async {
            self.run?.blockStart = start
            if start != nil { self.setSlow(false) }
            self.run?.recorder?.setBlock(since: start)
        }
    }

    /// `swings` in Unix time, which both devices share to within a second; the margins around a play are wider.
    func take(_ swings: RecentSwings) {
        media.async {
            let swings = swings.moved(by: Self.hostTime() + self.shift - Date().timeIntervalSince1970)
            self.senses.take(swings)
        }
    }

    /// What `senses` found out.
    private func take(_ news: SenseNews) {
        run?.recorder?.take(news)
        pace?.take(news)
        // At one picture a second the next one is far away.
        if isSlow { keepPace(at: Self.hostTime() + shift) }
        let lines = board.take(news)
        if run != nil { lines.forEach { Log.note(.capture, $0) } }
    }

    /// How many pictures the camera takes from now on.
    private func keepPace(at time: Double) {
        if pace == nil { pace = CameraPace(options, from: time) }
        pace?.isTrial = run?.blockStart != nil
        setSlow(run != nil && pace?.isSlow(at: time) == true)
    }

    /// Before every stop, or the next picture after it would come late.
    private func endPace() {
        pace = nil
        setSlow(false)
    }

    private func setSlow(_ slow: Bool) {
        guard slow != isSlow else { return }
        isSlow = slow
        let rate = slow ? options.emptyFPS : options.framesPerSecond
        Log.note(.capture, "\(slow ? "the court is empty" : "somebody may play"), \(rate) fps")
        setFrameRate(rate)
    }

    private func report(at time: Double) {
        guard let (report, line) = board.see(at: time, level: senses.level, seemsEmpty: pace?.isSlow(at: time) == true, backlog: run?.recorder?.backlog) else { return }
        if run != nil, let line { Log.note(.capture, line) }
        onEvent(.sensed(report))
    }

    /// Without frames a waiting snapshot would never be answered.
    func cancelSnapshots() { media.async { self.failSnapshots() } }

    private func failSnapshots() {
        waiting.forEach { $0.resume(throwing: CaptureFailure.notRunning) }
        waiting = []
    }

    private func answerSnapshots(_ sample: CMSampleBuffer) {
        guard !waiting.isEmpty, let pixels = CMSampleBufferGetImageBuffer(sample) else { return }
        let image = CIImage(cvPixelBuffer: pixels)
        guard let picture = pictures.createCGImage(image, from: image.extent) else { return }
        let snapshot = Snapshot(image: picture, time: CMSampleBufferGetPresentationTimeStamp(sample).seconds)
        waiting.forEach { $0.resume(returning: snapshot) }
        waiting = []
    }

    /// Capture times follow the session's clock, which may be the microphone's. Files use the host clock.
    private func onHostClock(_ sample: CMSampleBuffer) -> CMSampleBuffer? {
        let host = CMClockGetHostTimeClock()
        let clock = session.synchronizationClock ?? host
        if CFEqual(clock, host), shift == 0 { return sample }
        var count: CMItemCount = 0
        // Only asks for the count, so an "array too small" status is expected here.
        _ = CMSampleBufferGetSampleTimingInfoArray(sample, entryCount: 0, arrayToFill: nil, entriesNeededOut: &count)
        guard count > 0 else { return nil }
        var timing = [CMSampleTimingInfo](repeating: .invalid, count: count)
        guard CMSampleBufferGetSampleTimingInfoArray(sample, entryCount: count, arrayToFill: &timing, entriesNeededOut: nil) == noErr else { return nil }
        for index in timing.indices {
            let time = CMSyncConvertTime(timing[index].presentationTimeStamp, from: clock, to: host)
            timing[index].presentationTimeStamp = shift == 0 ? time : CMTimeAdd(time, CMTime(seconds: shift, preferredTimescale: 90_000))
            timing[index].decodeTimeStamp = .invalid
        }
        var copy: CMSampleBuffer?
        guard CMSampleBufferCreateCopyWithNewTiming(allocator: kCFAllocatorDefault, sampleBuffer: sample, sampleTimingEntryCount: count,
                                                    sampleTimingArray: &timing, sampleBufferOut: &copy) == noErr else { return nil }
        return copy
    }
}

extension CaptureEngine: AVCaptureVideoDataOutputSampleBufferDelegate, AVCaptureAudioDataOutputSampleBufferDelegate {
    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard run != nil || !waiting.isEmpty || senses.isOn, let sample = onHostClock(sampleBuffer) else { return }
        guard output === videoOutput else {
            senses.hear(sample)
            do { try run?.recorder?.append(audio: sample) } catch { replaceRecorder(after: error) }
            return
        }
        answerSnapshots(sample)
        if senses.isOn {
            let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
            keepPace(at: time)
            senses.see(sample, isSlow: isSlow)
            report(at: time)
        }
        guard run != nil else { return }
        if run?.recorder == nil, !hasGivenUp, away == nil { openRecorder() }
        guard let recorder = run?.recorder else { return }
        let (before, taken) = (recorder.dropped, recorder.taken)
        do {
            try recorder.append(video: sample)
        } catch {
            return replaceRecorder(after: error)
        }
        if recorder.dropped != before { reportDropped() }
        reportKept(recorder)
        guard recorder.taken > taken else { return }
        lastWritten = Self.hostTime()
        if isInterrupted, away == nil {
            isInterrupted = false
            onEvent(.resumed)
        }
    }

    func captureOutput(_ output: AVCaptureOutput, didDrop sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard output === videoOutput, let recorder = run?.recorder else { return }
        recorder.countDropped()
        reportDropped()
    }

    /// Once for every second more.
    private func reportKept(_ recorder: any FilmWriter) {
        guard let run, let kept = recorder.keptSeconds, run.kept + kept - run.keptTold >= 1 else { return }
        self.run?.keptTold = run.kept + kept
        onEvent(.kept(run.kept + kept))
    }

    private func reportDropped() { onEvent(.dropped((run?.dropped ?? 0) + (run?.recorder?.dropped ?? 0))) }
}
