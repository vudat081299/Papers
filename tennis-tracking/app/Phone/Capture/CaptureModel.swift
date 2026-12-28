import AudioToolbox
@preconcurrency import AVFoundation
import Observation
import TennisCore
import UIKit

/// State of the camera screen: set-up, recording, and closing the file.
@MainActor
@Observable
final class CaptureModel {
    enum Phase: Equatable {
        case preparing
        case denied(camera: Bool)
        case failed(String)
        case ready, starting, recording, finishing
        case finished(String)
    }

    struct Trialling: Equatable {
        var trial: Trial
        var index: Int
        /// Host time the running block began; `nil` between blocks.
        var startedAt: Double?
    }

    private(set) var phase: Phase = .preparing
    private(set) var info: SessionInfo?
    private(set) var startedAt: Date?
    private(set) var dropped = 0
    /// The last recording holds at least one picture.
    private(set) var hasFilmed = true
    private(set) var isLandscape = false
    private(set) var isLocked = false
    private(set) var calibration: CalibrationRecord?
    /// Why nothing is being filmed although the recording is open.
    private(set) var pause: CameraPause?
    private(set) var watch = WatchVerdict.notRecording("")
    private(set) var isCallingWatch = false
    /// The Watch did record this session at some point, so silence now means that it stopped.
    private(set) var watchHasRecorded = false
    /// When it began: claps count only from then on.
    private(set) var watchSince: Date?
    private(set) var isDimmed = false
    private(set) var framing: FramingCheck?
    private(set) var isCheckingFraming = false
    private(set) var trialling: Trialling?
    var consentGiven = false
    var error: String?

    let monitor = DeviceMonitor()
    @ObservationIgnored let app: AppModel
    @ObservationIgnored private var engine: CaptureEngine!
    @ObservationIgnored private var device: AVCaptureDevice?
    @ObservationIgnored private var rotation: AVCaptureDevice.RotationCoordinator?
    @ObservationIgnored private var rotationWatch: [NSKeyValueObservation] = []
    @ObservationIgnored private weak var layer: AVCaptureVideoPreviewLayer?
    @ObservationIgnored private var watchLoop: Task<Void, Never>?
    @ObservationIgnored private var cameraLoop: Task<Void, Never>?
    @ObservationIgnored private let launcher = WatchLauncher()
    /// Why the last request to the Watch failed.
    @ObservationIgnored private var watchProblem: String?
    /// Keep asking until it records. Not after the player stopped it on the Watch.
    @ObservationIgnored private var wantsWatch = false
    /// The player pressed "Thử lại", which also undoes an earlier Stop on the Watch.
    @ObservationIgnored private var playerAsked = false
    @ObservationIgnored private var hasAlerted = false
    @ObservationIgnored private var cooling: Date?
    @ObservationIgnored private var restarts = 0
    @ObservationIgnored private var isSavingBlock = false
    @ObservationIgnored private var brightness: CGFloat?

    init(app: AppModel) {
        self.app = app
        engine = CaptureEngine { [weak self] event in
            Task { @MainActor in self?.handle(event) }
        }
    }

    var session: AVCaptureSession { engine.session }
    var isRecording: Bool { phase == .recording }
    var isBusy: Bool { [.starting, .recording, .finishing].contains(phase) }
    var canStart: Bool { phase == .ready && isLandscape && consentGiven && !isStopVerdict }
    private var isStopVerdict: Bool {
        switch monitor.verdict {
        case .stop, .pause: return true
        case .fine, .warn: return false
        }
    }
    var usesWideLens: Bool { app.settings.wideLens && CaptureEngine.Lens.hasUltraWide }
    var healthIsRefused: Bool { launcher.isRefused }
    /// The Watch's own word when it is there, the player's choice otherwise.
    var isOnWrongWrist: Bool { (app.link.status?.wrist ?? app.settings.watchWrist) != (info?.racketHand ?? app.settings.racketHand) }

    // MARK: Opening and closing the screen

    func open() async {
        guard !isBusy else { return }
        phase = .preparing
        app.analysis.hold("camera")
        // A film left open by the last launch must be closed before a new one can go on with it.
        await app.recovery?.value
        guard await Self.allowed(.video) else { phase = .denied(camera: true); return }
        guard await Self.allowed(.audio) else { phase = .denied(camera: false); return }
        do {
            let camera = try await engine.configure(lens: usesWideLens ? .ultraWide : .wide)
            device = camera
            isLocked = false
            calibration = nil
            followRotation()
            await engine.start()
            phase = .ready
        } catch let failure as CaptureFailure {
            phase = .failed(failure.message)
        } catch {
            Log.fail(.capture, "open the camera", error)
            phase = .failed("Không mở được camera. " + ErrorText.advice(error))
        }
        monitor.start { [weak self] verdict in self?.follow(verdict) }
        ScreenAwake.set("camera", true)
        if app.link.availability == .reachable || app.link.availability == .unreachable { await launcher.ask() }
    }

    func close() {
        guard !isBusy else { return }
        setDimmed(false)
        engine.halt()
        monitor.stop()
        rotationWatch = []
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

    func attach(_ layer: AVCaptureVideoPreviewLayer) {
        self.layer = layer
        followRotation()
    }

    private func followRotation() {
        guard let device, let layer else { return }
        let coordinator = AVCaptureDevice.RotationCoordinator(device: device, previewLayer: layer)
        rotation = coordinator
        rotationWatch = [
            coordinator.observe(\.videoRotationAngleForHorizonLevelPreview, options: [.initial, .new]) { [weak self] _, _ in
                Task { @MainActor in self?.applyRotation() }
            },
            coordinator.observe(\.videoRotationAngleForHorizonLevelCapture, options: [.new]) { [weak self] _, _ in
                Task { @MainActor in self?.applyRotation() }
            },
        ]
    }

    private func applyRotation() {
        guard let rotation else { return }
        let preview = rotation.videoRotationAngleForHorizonLevelPreview
        if let connection = layer?.connection, connection.isVideoRotationAngleSupported(preview) { connection.videoRotationAngle = preview }
        let capture = rotation.videoRotationAngleForHorizonLevelCapture
        isLandscape = capture == 0 || capture == 180
        // Turning the picture now would no longer match the calibrated lines.
        if isLandscape, calibration == nil, !isBusy { engine.setRotation(capture) }
    }

    // MARK: Set-up

    func changeLens(wide: Bool) async {
        guard phase == .ready, wide != usesWideLens else { return }
        app.settings.wideLens = wide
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
            framing = try await Task.detached { try FramingCheck.run(snapshot) }.value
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
        guard isRecording, let info else { return }
        do {
            try await app.repository.appendCalibration(record, session: info.sessionID)
        } catch {
            Log.fail(.session, "write a calibration", error)
            self.error = "Chưa lưu được lần đánh dấu vạch sân này."
        }
    }

    /// Black screen without the picture, which is what costs heat. The player's own brightness comes back afterwards.
    func setDimmed(_ dimmed: Bool) {
        guard dimmed != isDimmed else { return }
        isDimmed = dimmed
        layer?.connection?.isEnabled = !dimmed
        if dimmed {
            brightness = UIScreen.main.brightness
            // Dark, but a warning can still be read.
            UIScreen.main.brightness = min(UIScreen.main.brightness, 0.15)
        } else if let brightness {
            UIScreen.main.brightness = brightness
            self.brightness = nil
        }
    }

    // MARK: Recording

    func start() async {
        guard canStart else { return }
        phase = .starting
        dropped = 0
        hasFilmed = false
        pause = nil
        cooling = nil
        restarts = 0
        if let wrist = app.link.status?.wrist { app.settings.watchWrist = wrist }
        // The Watch is still recording a session this phone knows: the app was closed or stopped in between.
        var known: SessionInfo?
        if app.link.isFresh(), let status = app.link.status, status.state == .recording {
            known = (try? await app.repository.info(status.sessionID)) ?? nil
        }
        let info = known ?? app.settings.newSession(phoneModel: Device.model)
        do {
            if !isLocked { try await engine.setLocked(true); isLocked = true }
            if known == nil {
                try await app.repository.create(info)
            } else {
                // The app may have been closed without closing the film.
                _ = await VideoParts.repair(in: app.repository.folder(info.sessionID), seconds: MovieRecorder.playableSeconds)
            }
            Log.file.follow(app.repository.folder(info.sessionID))
            let (unix, uptime) = (Date().timeIntervalSince1970, CaptureEngine.hostTime())
            let clock = try await app.repository.work(info.sessionID).clock ?? ClockAnchor(unix: unix, uptime: uptime)
            let shift = clock.shift(unix: unix, uptime: uptime)
            // Drawn before Start, so its time does not know yet what the clock has missed.
            var calibration = calibration
            calibration?.validFrom += shift
            if let calibration { try await app.repository.appendCalibration(calibration, session: info.sessionID) }
            try await app.repository.updateWork(info.sessionID) {
                $0.recordingOpen = true
                $0.stopReason = nil
                $0.clock = clock
            }
            try await engine.startRecording(in: app.repository.folder(info.sessionID), clock: clock, shift: shift)
        } catch {
            Log.fail(.capture, "start filming", error)
            if known == nil {
                try? await app.repository.delete(info.sessionID)
            } else {
                try? await app.repository.updateWork(info.sessionID) { $0.recordingOpen = false }
            }
            phase = .ready
            self.error = "Chưa bắt đầu quay được. " + ErrorText.advice(error)
            return
        }
        Log.note(.session, (known == nil ? "filming" : "filming again") + ", \(usesWideLens ? "ultra wide" : "wide") lens")
        self.info = info
        startedAt = Date()
        phase = .recording
        do {
            // Without this the system mutes every tap and alarm while the microphone is in use.
            try AVAudioSession.sharedInstance().setAllowHapticsAndSystemSoundsDuringRecording(true)
        } catch {
            Log.fail(.capture, "allow alarms while recording", error)
        }
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        app.link.onBlock = { [weak self] press in Task { await self?.take(press) } }
        followWatch()
        watchCamera()
    }

    /// `reason`: filming ends by itself. Only the player's own Stop also stops the Watch.
    func stop(reason: String? = nil) async {
        guard phase == .recording, let info else { return }
        phase = .finishing
        setDimmed(false)
        let closing = UIApplication.shared.beginBackgroundTask(withName: "close video")
        defer { UIApplication.shared.endBackgroundTask(closing) }
        Log.note(.session, "filming ends: \(reason ?? "Stop pressed")")
        watchLoop?.cancel()
        cameraLoop?.cancel()
        app.link.onBlock = nil
        if trialling?.startedAt != nil { await finishBlock() }
        trialling = nil
        if let reason { push(camera: .stopped, reason: reason, stored: true) }
        var note = reason
        do {
            let result = try await engine.stopRecording()
            dropped = result.dropped
            hasFilmed = result.frames > 0
            if !hasFilmed {
                note = (note.map { $0 + " " } ?? "") + "Lần quay này không có hình nào. Số đo của Watch vẫn còn nếu Watch đã ghi."
                UINotificationFeedbackGenerator().notificationOccurred(.error)
            }
            if !result.isWhole { note = (note.map { $0 + " " } ?? "") + "Video bị ngắt nên có thể thiếu vài giây cuối." }
            if result.parts > 1 { note = (note.map { $0 + " " } ?? "") + VideoParts.note(result.parts) }
        } catch {
            Log.fail(.writer, "close the film", error)
            note = note ?? "Video không đóng được bình thường. Phần đã lưu có thể vẫn dùng được."
        }
        // After the video, so closing the file never waits for the Watch.
        if reason == nil { await stopWatch() }
        let (count, text) = (dropped, note)
        do {
            try await app.repository.updateWork(info.sessionID) {
                $0.recordingOpen = false
                $0.droppedFrames = count
                $0.stopReason = text
            }
        } catch {
            Log.fail(.session, "note that the session is over", error)
        }
        let finalID = await app.recordingFinished(info.sessionID)
        phase = .finished(finalID)
        close()
    }

    /// The Watch goes on after the camera stopped by itself, until the player says so here or there.
    func stopWatch() async {
        guard let info else { return }
        push(wantsRecording: false, camera: .stopped, stored: true)
        guard app.link.availability == .reachable else { return }
        for id in WatchVerdict.idsToStop(status: app.link.status, isFresh: app.link.isFresh(), sessionID: info.sessionID) {
            let reply = await app.link.stop(id)
            if !reply.ok { Log.note(.watch, "did not stop: \(reply.reason)") }
        }
    }

    // MARK: The camera stops by itself

    private func handle(_ event: CaptureEngine.Event) {
        switch event {
        case .dropped(let count): dropped = count
        case .interrupted(let reason):
            guard isRecording || phase == .starting else { return }
            // Leaving the app during a call reports twice; the first reason is the real one.
            if pause == nil { pause = reason }
            push(stored: true)
        case .resumed:
            guard isRecording || phase == .starting else { return }
            Log.note(.capture, "filming again")
            pause = nil
            restarts = 0
            push(stored: true)
        case .cameraFailed:
            engine.cancelSnapshots()
            if isRecording || phase == .starting {
                Task { await restartCamera() }
            } else if phase == .ready {
                phase = .failed("Camera gặp lỗi. " + ErrorText.advice(nil))
            }
        case .writerFailed(let isFull):
            let reason = isFull ? "Bộ nhớ iPhone đã đầy nên đã dừng quay. Phần đã quay vẫn còn." : "iPhone không ghi được video nên đã dừng quay. Phần đã quay vẫn còn."
            if isRecording { Task { await stop(reason: reason) } }
        }
    }

    private func restartCamera() async {
        pause = pause ?? .unknown
        push(stored: true)
        restarts += 1
        guard restarts <= 3 else {
            // Its own task, because `stop` cancels the one this may run in.
            Task { await stop(reason: "Camera gặp lỗi nên đã dừng quay. Phần đã quay vẫn còn.") }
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
                guard let self, self.isRecording else { return }
                // Any other pause ends by itself and may last.
                guard self.pause == nil || (self.pause == .unknown && self.restarts > 0),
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
            Task { await stop(reason: reason) }
            return
        }
        if let cooling {
            guard CameraPause.canResumeAfterHeat(monitor.conditions, pausedFor: Date().timeIntervalSince(cooling)) else { return }
            self.cooling = nil
            Task { await engine.start() }
            return
        }
        if case .pause(let reason) = verdict {
            cooling = Date()
            engine.halt()
            engine.pause(reason)
        }
    }

    /// The system closes the encoder in the background, so the file is closed first, with a little time to do it.
    func leftApp() {
        setDimmed(false)
        guard isRecording else { return }
        let time = UIApplication.shared.beginBackgroundTask(withName: "keep video")
        engine.pause(.background)
        Task {
            try? await Task.sleep(for: .seconds(5))
            UIApplication.shared.endBackgroundTask(time)
        }
    }

    func cameBack() { if isRecording, cooling == nil { Task { await engine.start() } } }

    // MARK: The Watch

    private func push(wantsRecording: Bool = true, camera: PhoneState.Camera? = nil, reason: String? = nil, stored: Bool) {
        guard let info else { return }
        let camera = camera ?? (pause == nil ? .filming : .paused)
        app.link.push(PhoneState(session: info, wantsRecording: wantsRecording, camera: camera, reason: reason ?? pause?.reason ?? "",
                                 block: wantsRecording && isRecording ? cue : nil), stored: stored)
    }

    private func followWatch() {
        watch = .notRecording("Đang gọi Watch…")
        watchHasRecorded = false
        watchSince = nil
        watchProblem = nil
        wantsWatch = true
        playerAsked = false
        hasAlerted = false
        watchLoop = Task { [weak self] in
            var round = 0
            while !Task.isCancelled {
                guard let self else { return }
                self.push(stored: false)
                await self.judgeWatch()
                switch self.watch {
                case .notRecording where self.wantsWatch && round % 2 == 0: await self.callWatch(opening: round % 6 == 0)
                // A crashed app is opened again by this and then goes on by itself.
                case .lost where round % 10 == 9: await self.callWatch(opening: true)
                default: break
                }
                round += 1
                try? await Task.sleep(for: .seconds(TennisConfig.statusIntervalSeconds))
            }
        }
    }

    /// The player's button.
    func retryWatch() async {
        wantsWatch = true
        playerAsked = true
        await callWatch(opening: true)
    }

    /// Asks the Watch to record this session. `opening`: first have the system open its app.
    private func callWatch(opening: Bool) async {
        guard isRecording, let info, !isCallingWatch else { return }
        isCallingWatch = true
        defer { isCallingWatch = false }
        push(stored: true)
        if opening {
            let problem = await launcher.launch()
            // Stop may have been pressed meanwhile; asking now would leave the Watch recording alone.
            guard isRecording, self.info?.sessionID == info.sessionID else { return }
            watchProblem = problem
        }
        if app.link.availability == .reachable {
            let reply = await app.link.start(info, byPlayer: playerAsked)
            if reply.ok { playerAsked = false }
            if !reply.ok { Log.note(.watch, "did not start: \(reply.reason)") }
            watchProblem = reply.ok ? nil : reply.reason
        }
        await judgeWatch()
    }

    private func judgeWatch() async {
        guard isRecording, let info, let startedAt else { return }
        let link = app.link
        let status = (link.statusDate ?? .distantPast) >= startedAt ? link.status : nil
        let old = watch
        watch = .judge(status: status, isFresh: link.isFresh(), availability: link.availability, sessionID: info.sessionID, problem: watchProblem)
        if old != watch { Log.note(.watch, "\(watch)") }
        if case .separate(let id) = watch, !watchHasRecorded {
            do {
                try await app.repository.updateWork(info.sessionID) { $0.watchSessionID = id }
            } catch {
                Log.fail(.session, "note the Watch session", error)
            }
        }
        if watch.hasRecording {
            watchHasRecorded = true
            if !old.hasRecording { watchSince = Date() }
            wantsWatch = false
            playerAsked = false
            hasAlerted = false
            await keepWrist(status?.wrist)
        } else if case .notRecording = watch, !hasAlerted, watchHasRecorded || Date().timeIntervalSince(startedAt) > 10 {
            hasAlerted = true
            setDimmed(false)
            UINotificationFeedbackGenerator().notificationOccurred(.error)
            // An alarm sound of the system, with vibration.
            AudioServicesPlayAlertSound(1005)
        }
    }

    /// `session.json` was written before the Watch had said which wrist it is on.
    private func keepWrist(_ wrist: Hand?) async {
        guard let wrist, let info, info.watchWrist != wrist, watch == .recording else { return }
        do {
            try await app.repository.updateInfo(info.sessionID) { $0.watchWrist = wrist }
            self.info?.watchWrist = wrist
            app.settings.watchWrist = wrist
        } catch {
            Log.fail(.session, "write the wrist", error)
        }
    }

    func prepareNext() async {
        info = nil
        startedAt = nil
        consentGiven = false
        framing = nil
        phase = .ready
        await open()
    }

    // MARK: Trial blocks

    func choose(_ trial: Trial?) {
        trialling = trial.flatMap { trial in trial.nextIndex.map { Trialling(trial: trial, index: $0) } }
    }

    /// The running or next block as the Watch shows it.
    private var cue: BlockCue? {
        trialling.map { current in
            BlockCue(id: current.trial.blockID(current.index), number: current.index + 1, total: current.trial.order.count,
                     title: current.trial.armTitle(current.index), way: current.trial.way(current.index),
                     strokes: current.trial.strokesPerBlock, isRunning: current.startedAt != nil)
        }
    }

    func beginBlock() {
        guard isRecording, trialling != nil, trialling?.startedAt == nil else { return }
        trialling?.startedAt = engine.now()
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        push(stored: true)
    }

    /// A press on the Watch. It can come late or more than once; a block that is over is simply shown again.
    private func take(_ press: BlockPress) async {
        guard isRecording, press.sessionID == info?.sessionID else { return }
        if let cue, cue.id == press.blockID {
            let (now, unix) = (engine.now(), Date().timeIntervalSince1970)
            func here(_ time: Double) -> Double { now - max(0, unix - time) }
            if trialling?.startedAt == nil { trialling?.startedAt = here(press.begin) }
            if let end = press.end { await finishBlock(at: here(end)) }
        }
        push(stored: true)
    }

    func finishBlock(at time: Double? = nil) async {
        guard !isSavingBlock, var current = trialling, let start = current.startedAt, let info else { return }
        isSavingBlock = true
        defer { isSavingBlock = false }
        let block = BlockRecord(blockID: current.trial.blockID(current.index), trialID: current.trial.id, startT: start, endT: time ?? engine.now(),
                                drill: current.trial.name, arm: current.trial.order[current.index],
                                plannedStrokes: current.trial.strokesPerBlock, plannedBlocks: current.trial.order.count)
        do {
            try await app.repository.appendBlock(block, session: info.sessionID)
        } catch {
            Log.fail(.session, "write a block", error)
            self.error = "Chưa lưu được lượt này. Hãy đánh lại lượt."
            trialling?.startedAt = nil
            push(stored: true)
            return
        }
        current.trial.record(index: current.index, sessionID: info.sessionID)
        await app.save(current.trial)
        trialling = current.trial.nextIndex.map { Trialling(trial: current.trial, index: $0) }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        push(stored: true)
    }
}
