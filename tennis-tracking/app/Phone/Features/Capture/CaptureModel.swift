import AudioToolbox
@preconcurrency import AVFoundation
import Observation
import TennisCore
import UIKit

/// The camera screen: opening the camera, one recording from Start to the closed file, and what to do when the camera stops by itself.
@MainActor
@Observable
final class CaptureModel {
    enum Phase: Equatable {
        case preparing
        case denied(camera: Bool)
        case failed(String)
        case ready, starting, recording, finishing
        case finished(Finished)
    }

    /// The recording on screen, kept after Stop so that the Watch can still be stopped.
    struct Recording {
        var info: SessionInfo
        /// `nil` until the film runs.
        var startedAt: Date?
        var dropped = 0
        /// Why nothing is being filmed although the recording is open.
        var pause: CameraPause?
        /// Since when the phone has been cooling down.
        fileprivate var cooling: Date?
        fileprivate var restarts = 0
    }

    struct Finished: Equatable {
        var sessionID: String
        /// At least one picture was filmed.
        var hasFilmed: Bool
        /// What the player should know about the film.
        var note: String?
        /// The Watch's own session, which the film is joined with later.
        var watchSessionID: String?
    }

    private(set) var phase: Phase = .preparing
    private(set) var recording: Recording?
    private(set) var isLocked = false
    private(set) var calibration: CalibrationRecord?
    private(set) var framing: FramingCheck?
    private(set) var isCheckingFraming = false
    var consentGiven = false
    /// Empty for every new session: a name left over from the last one would spoil the comparison between sessions.
    var drill = ""
    var error: String?

    let app: AppModel
    let monitor = DeviceMonitor()
    let blocks: TrialBlocks
    @ObservationIgnored private(set) lazy var picture = CameraPicture { [weak self] in self?.turnFilm($0) }
    @ObservationIgnored private(set) lazy var watch = WatchCaller(link: app.link) { [weak self] in await self?.follow($0) }
    // Made when first used: SwiftUI builds a model for every redraw of the parent and keeps only the first.
    @ObservationIgnored private lazy var engine = CaptureEngine { [weak self] event in
        Task { @MainActor in self?.handle(event) }
    }
    @ObservationIgnored private var cameraLoop: Task<Void, Never>?
    /// Changes when the screen is opened or closed, so that an opening still under way knows that it is out of date.
    @ObservationIgnored private var visit = 0

    init(app: AppModel, trialID: String? = nil) {
        self.app = app
        blocks = TrialBlocks(repository: app.repository) { [weak app] in await app?.save($0) }
        blocks.choose(app.trials.first { $0.id == trialID })
    }

    var session: AVCaptureSession { engine.session }
    var isRecording: Bool { phase == .recording }
    var isBusy: Bool { [.starting, .recording, .finishing].contains(phase) }
    var lens: CameraLens { app.settings.wideLens && CaptureEngine.hasUltraWide ? .ultraWide : .wide }
    /// The Watch's own word when it is there, the player's choice otherwise.
    var isOnWrongWrist: Bool { (app.link.status?.wrist ?? app.settings.watchWrist) != (recording?.info.racketHand ?? app.settings.racketHand) }

    // MARK: Opening and closing the screen

    func open() async {
        guard !isBusy else { return }
        visit += 1
        let current = visit
        phase = .preparing
        app.analysis.hold("camera")
        // A film left open by the last launch must be closed before a new one can go on with it.
        await app.recovery?.value
        guard current == visit else { return }
        let result = await prepareCamera()
        // The screen was closed meanwhile: the camera must not come on again.
        guard current == visit else { return }
        if result == .ready { await engine.start() }
        guard current == visit else { return }
        phase = result
        if case .denied = result { return }
        monitor.start { [weak self] verdict in self?.follow(verdict) }
        ScreenAwake.set("camera", true)
        await watch.askPermission()
    }

    private func prepareCamera() async -> Phase {
        guard await Self.allowed(.video) else { return .denied(camera: true) }
        guard await Self.allowed(.audio) else { return .denied(camera: false) }
        do {
            let camera = try await engine.configure(lens: lens)
            isLocked = false
            calibration = nil
            picture.show(camera)
            return .ready
        } catch let failure as CaptureFailure {
            return .failed(failure.message)
        } catch {
            Log.fail(.capture, "open the camera", error)
            return .failed("Không mở được camera. " + ErrorText.advice(error))
        }
    }

    func close() {
        guard !isBusy else { return }
        visit += 1
        picture.close()
        engine.halt()
        monitor.stop()
        ScreenAwake.set("camera", false)
        app.analysis.unhold("camera")
    }

    private static func allowed(_ type: AVMediaType) async -> Bool {
        switch AVCaptureDevice.authorizationStatus(for: type) {
        case .authorized: return true
        case .notDetermined: return await AVCaptureDevice.requestAccess(for: type)
        default: return false
        }
    }

    /// Not once the lines are marked or the film runs: a turned picture would no longer match them.
    private func turnFilm(_ angle: CGFloat) {
        if calibration == nil, !isBusy { engine.setRotation(angle) }
    }

    // MARK: Set-up

    func changeLens(_ lens: CameraLens) async {
        guard phase == .ready, lens != self.lens else { return }
        app.settings.wideLens = lens == .ultraWide
        framing = nil
        await open()
    }

    func setLocked(_ locked: Bool) async {
        do {
            try await engine.setLocked(locked)
            isLocked = locked
            if !locked { calibration = nil }
        } catch {
            Log.fail(.capture, "lock the focus", error)
            self.error = "Chưa khoá được nét. Hãy thử lại."
        }
    }

    func checkFraming() async {
        isCheckingFraming = true
        defer { isCheckingFraming = false }
        do {
            let snapshot = try await engine.snapshot()
            let lens = lens
            framing = try await Task.detached { try FramingCheck.run(snapshot, lens: lens) }.value
        } catch {
            Log.fail(.capture, "check the picture", error)
            self.error = "Chưa kiểm tra được khung hình. Hãy thử lại."
        }
    }

    /// A still picture to tap the lines on. Focus is locked first, because refocusing changes the scale.
    func freezeForCalibration() async -> Snapshot? {
        if !isLocked { await setLocked(true) }
        do {
            return try await engine.snapshot()
        } catch {
            Log.fail(.capture, "take a still", error)
            self.error = "Chưa chụp được khung hình. Hãy thử lại."
            return nil
        }
    }

    func useCalibration(_ record: CalibrationRecord) async {
        calibration = record
        guard isRecording, let recording else { return }
        do {
            try await app.repository.appendCalibration(record, session: recording.info.sessionID)
        } catch {
            Log.fail(.session, "write a calibration", error)
            self.error = "Chưa lưu được lần đánh dấu vạch sân này."
        }
    }

    // MARK: Recording

    func start() async {
        guard setup().blocker == nil else { return }
        phase = .starting
        if let wrist = app.link.status?.wrist { app.settings.watchWrist = wrist }
        let known = await sessionOnTheWatch()
        let info = known ?? app.settings.newSession(phoneModel: Device.model, drill: drill)
        recording = Recording(info: info)
        do {
            if !isLocked { try await engine.setLocked(true); isLocked = true }
            if known == nil {
                try await app.repository.create(info)
            } else {
                // The app may have been closed without closing the film.
                _ = await VideoParts.repair(in: app.repository.folder(info.sessionID), seconds: MovieRecorder.playableSeconds)
            }
            Log.file.follow(app.repository.folder(info.sessionID))
            try await film(info.sessionID)
        } catch {
            Log.fail(.capture, "start filming", error)
            if known == nil {
                try? await app.repository.delete(info.sessionID)
            } else {
                try? await app.repository.updateWork(info.sessionID) { $0.recordingOpen = false }
            }
            recording = nil
            phase = .ready
            self.error = "Chưa bắt đầu quay được. " + ErrorText.advice(error)
            return
        }
        Log.note(.session, (known == nil ? "filming" : "filming again") + ", \(lens.rawValue) lens")
        recording?.startedAt = Date()
        phase = .recording
        do {
            // Without this the system mutes every tap and alarm while the microphone is in use.
            try AVAudioSession.sharedInstance().setAllowHapticsAndSystemSoundsDuringRecording(true)
        } catch {
            Log.fail(.capture, "allow alarms while recording", error)
        }
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        app.link.onBlock = { [weak self] press in Task { await self?.take(press) } }
        watch.begin(info)
        watchCamera()
    }

    /// The Watch is still recording a session this phone knows: the app was closed or stopped in between.
    private func sessionOnTheWatch() async -> SessionInfo? {
        guard app.link.isRecording, let id = app.link.status?.sessionID else { return nil }
        return (try? await app.repository.info(id)) ?? nil
    }

    /// Every film of a session is on the clock of its first one.
    private func film(_ id: String) async throws {
        let (unix, uptime) = (Date().timeIntervalSince1970, CaptureEngine.hostTime())
        let clock = try await app.repository.work(id).clock ?? ClockAnchor(unix: unix, uptime: uptime)
        let shift = clock.shift(unix: unix, uptime: uptime)
        if var calibration {
            // Drawn before Start, so its time does not know yet what the clock has missed.
            calibration.validFrom += shift
            try await app.repository.appendCalibration(calibration, session: id)
        }
        try await app.repository.updateWork(id) {
            $0.recordingOpen = true
            $0.stopReason = nil
            $0.clock = clock
        }
        try await engine.startRecording(in: app.repository.folder(id), clock: clock, shift: shift)
    }

    /// `reason`: filming ends by itself. Only the player's own Stop also stops the Watch.
    func stop(reason: String? = nil) async {
        guard phase == .recording, let id = recording?.info.sessionID else { return }
        phase = .finishing
        picture.setDimmed(false)
        let closing = UIApplication.shared.beginBackgroundTask(withName: "close video")
        defer { UIApplication.shared.endBackgroundTask(closing) }
        Log.note(.session, "filming ends: \(reason ?? "Stop pressed")")
        watch.end()
        cameraLoop?.cancel()
        app.link.onBlock = nil
        await finishBlock()
        blocks.choose(nil)
        if let reason { push(camera: .stopped, reason: reason, stored: true) }
        let film = await closeFilm()
        let note = ([reason].compactMap { $0 } + film.notes).joined(separator: " ")
        // After the video, so closing the file never waits for the Watch.
        if reason == nil { await stopWatch() }
        do {
            try await app.repository.updateWork(id) {
                $0.recordingOpen = false
                $0.droppedFrames = film.dropped
                $0.stopReason = note.isEmpty ? nil : note
            }
        } catch {
            Log.fail(.session, "note that the session is over", error)
        }
        let finalID = await app.recordingFinished(id)
        let watchID = try? await app.repository.work(finalID).watchSessionID
        phase = .finished(Finished(sessionID: finalID, hasFilmed: film.hasFilmed, note: note.isEmpty ? nil : note, watchSessionID: watchID))
        close()
    }

    /// `notes`: what the player should know about the film.
    private func closeFilm() async -> (hasFilmed: Bool, dropped: Int, notes: [String]) {
        do {
            let result = try await engine.stopRecording()
            var notes: [String] = []
            if result.frames == 0 {
                notes.append("Lần quay này không có hình nào. Số đo của Watch vẫn còn nếu Watch đã ghi.")
                UINotificationFeedbackGenerator().notificationOccurred(.error)
            }
            if !result.isWhole { notes.append("Video bị ngắt nên có thể thiếu vài giây cuối.") }
            if result.parts > 1 { notes.append(VideoParts.note(result.parts)) }
            return (result.frames > 0, result.dropped, notes)
        } catch {
            Log.fail(.writer, "close the film", error)
            return (false, recording?.dropped ?? 0, ["Video không đóng được bình thường. Phần đã lưu có thể vẫn dùng được."])
        }
    }

    /// The Watch goes on after the camera stopped by itself, until the player says so here or there.
    func stopWatch() async {
        guard let id = recording?.info.sessionID else { return }
        push(wantsRecording: false, camera: .stopped, stored: true)
        await watch.stopWatch(id)
    }

    func prepareNext() async {
        recording = nil
        consentGiven = false
        drill = ""
        framing = nil
        await open()
    }

    /// The film may have been joined with the Watch's own session since it was closed.
    func currentID(of finished: Finished) -> String {
        if app.sessions?.contains(where: { $0.id == finished.sessionID }) == true { return finished.sessionID }
        return finished.watchSessionID ?? finished.sessionID
    }

    // MARK: The camera stops by itself

    private var isFilming: Bool { phase == .recording || phase == .starting }

    private func handle(_ event: CaptureEngine.Event) {
        switch event {
        case .dropped(let count): recording?.dropped = count
        case .interrupted(let reason):
            guard isFilming else { return }
            // Leaving the app during a call reports twice; the first reason is the real one.
            if recording?.pause == nil { recording?.pause = reason }
            // Bright again, to be seen from the court. A phone that is too hot stays dark.
            if reason != .heat { picture.setDimmed(false) }
            push(stored: true)
        case .resumed:
            guard isFilming else { return }
            Log.note(.capture, "filming again")
            recording?.pause = nil
            recording?.restarts = 0
            push(stored: true)
        case .cameraFailed:
            engine.cancelSnapshots()
            if isFilming {
                Task { await restartCamera() }
            } else if phase == .ready {
                phase = .failed("Camera gặp lỗi. " + ErrorText.advice(nil))
            }
        case .writerFailed(let isFull):
            let reason = isFull ? "Bộ nhớ iPhone đã đầy" : "iPhone không ghi được video"
            Task { await stop(reason: Self.stopped(because: reason)) }
        }
    }

    private static func stopped(because reason: String) -> String { reason + " nên đã dừng quay. Phần đã quay vẫn còn." }

    private func restartCamera() async {
        recording?.pause = recording?.pause ?? .unknown
        push(stored: true)
        recording?.restarts += 1
        guard let restarts = recording?.restarts, restarts <= 3 else {
            // Its own task, because `stop` cancels the one this may run in.
            Task { await stop(reason: Self.stopped(because: "Camera gặp lỗi")) }
            return
        }
        try? await Task.sleep(for: .seconds(2))
        if isRecording { await engine.start() }
    }

    /// A camera can fail without a word; then the screen would claim to film.
    private func watchCamera() {
        cameraLoop = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(1))
                guard let self, self.isRecording, let recording = self.recording else { return }
                // Any other pause ends by itself and may last.
                guard recording.pause == nil || (recording.pause == .unknown && recording.restarts > 0),
                      self.engine.silence() > CaptureSafety.maxSecondsWithoutFrames else { continue }
                Log.note(.capture, "no frames")
                self.engine.halt()
                self.engine.pause(.unknown)
                await self.restartCamera()
            }
        }
    }

    private func follow(_ verdict: CaptureSafety.Verdict) {
        guard isRecording else { return }
        if case .stop(let reason) = verdict {
            Task { await stop(reason: Self.stopped(because: reason)) }
        } else if let since = recording?.cooling {
            guard CameraPause.canResumeAfterHeat(monitor.conditions, pausedFor: Date().timeIntervalSince(since)) else { return }
            recording?.cooling = nil
            Task { await engine.start() }
        } else if case .pause(let reason) = verdict {
            recording?.cooling = Date()
            engine.halt()
            engine.pause(reason)
        }
    }

    /// The system closes the encoder in the background, so the file is closed first, with a little time to do it.
    func leftApp() {
        picture.setDimmed(false)
        guard isRecording else { return }
        let time = UIApplication.shared.beginBackgroundTask(withName: "keep video")
        engine.pause(.background)
        Task {
            try? await Task.sleep(for: .seconds(5))
            UIApplication.shared.endBackgroundTask(time)
        }
    }

    func cameBack() { if isRecording, recording?.cooling == nil { Task { await engine.start() } } }

    // MARK: The Watch

    private func push(wantsRecording: Bool = true, camera: PhoneState.Camera? = nil, reason: String? = nil, stored: Bool) {
        guard let recording else { return }
        let camera = camera ?? (recording.pause == nil ? .filming : .paused)
        app.link.push(PhoneState(session: recording.info, wantsRecording: wantsRecording, camera: camera, reason: reason ?? recording.pause?.reason ?? "",
                                 block: wantsRecording && isRecording ? blocks.cue : nil), stored: stored)
    }

    private func follow(_ event: WatchCaller.Event) async {
        guard isRecording, let info = recording?.info else { return }
        switch event {
        case .due(let stored): push(stored: stored)
        case .separate(let id):
            do {
                try await app.repository.updateWork(info.sessionID) { $0.watchSessionID = id }
            } catch {
                Log.fail(.session, "note the Watch session", error)
            }
        case .worn(let wrist):
            // `session.json` was written before the Watch had said which wrist it is on.
            guard info.watchWrist != wrist else { return }
            do {
                try await app.repository.updateInfo(info.sessionID) { $0.watchWrist = wrist }
                recording?.info.watchWrist = wrist
                app.settings.watchWrist = wrist
            } catch {
                Log.fail(.session, "write the wrist", error)
            }
        case .missing:
            picture.setDimmed(false)
            UINotificationFeedbackGenerator().notificationOccurred(.error)
            // An alarm sound of the system, with vibration.
            AudioServicesPlayAlertSound(1005)
        }
    }

    // MARK: Trial blocks

    func beginBlock() {
        guard isRecording, blocks.current != nil, blocks.current?.startedAt == nil else { return }
        blocks.begin(at: engine.now())
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        push(stored: true)
    }

    func finishBlock(at time: Double? = nil) async {
        guard let id = recording?.info.sessionID else { return }
        do {
            guard try await blocks.finish(at: time ?? engine.now(), session: id) else { return }
            UINotificationFeedbackGenerator().notificationOccurred(.success)
        } catch {
            Log.fail(.session, "write a block", error)
            self.error = "Chưa lưu được lượt này. Hãy đánh lại lượt."
        }
        push(stored: true)
    }

    private func take(_ press: BlockPress) async {
        guard isRecording, press.sessionID == recording?.info.sessionID else { return }
        if let end = blocks.take(press, now: engine.now(), unix: Date().timeIntervalSince1970) { await finishBlock(at: end) }
        push(stored: true)
    }
}
