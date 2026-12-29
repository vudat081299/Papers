import AudioToolbox
@preconcurrency import AVFoundation
import Observation
import TennisCore
import UIKit

/// The camera screen: opening the camera and one recording from Start to the closed file. What is prepared before is in `CameraSetup`,
/// a camera that stops by itself in `CameraKeeper`, the Watch in `WatchCaller`, the trial in `TrialBlocks`.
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
        /// Only the iPhone records.
        var withoutWatch = false
        /// Seconds kept so far; `nil` when everything is.
        var kept: Double?
        /// `nil` until the film runs.
        var startedAt: Date?
        var dropped = 0
    }

    struct Finished: Equatable {
        var sessionID: String
        /// At least one picture was filmed.
        var hasFilmed: Bool
        /// What the player should know about the film.
        var note: String?
        /// The Watch's own session, which the film is joined with later.
        var watchSessionID: String?
        /// The trial that was played, and how many of its blocks in this film.
        var trial: PlayedTrial?
    }

    private(set) var phase: Phase = .preparing
    private(set) var recording: Recording?
    var consentGiven = false
    /// Empty for every new session: a name left over from the last one would spoil the comparison between sessions.
    var drill = ""
    /// The player films without the Watch although there is one.
    var skipsWatch = false
    var error: String?

    let app: AppModel
    let monitor = DeviceMonitor()
    let blocks: TrialBlocks
    @ObservationIgnored private(set) lazy var picture = CameraPicture { [weak self] in self?.turnFilm($0) }
    @ObservationIgnored private(set) lazy var watch = WatchCaller(link: app.link) { [weak self] in await self?.follow($0) }
    @ObservationIgnored private(set) lazy var camera = CameraSetup(engine: engine) { [weak self] in self?.error = $0 }
    @ObservationIgnored private(set) lazy var keeper = CameraKeeper(engine: engine) { [weak self] in self?.follow($0) }
    // Made when first used: SwiftUI builds a model for every redraw of the parent and keeps only the first.
    @ObservationIgnored private lazy var engine = CaptureEngine { [weak self] event in
        Task { @MainActor in self?.handle(event) }
    }
    /// Notes how long the film is while it runs.
    @ObservationIgnored private var timekeeper: Task<Void, Never>?
    /// Changes when the screen is opened or closed, so that an opening still under way knows that it is out of date.
    @ObservationIgnored private var visit = 0

    init(app: AppModel, trialID: String? = nil) {
        self.app = app
        blocks = TrialBlocks(repository: app.repository) { [weak app] in await app?.save($0) }
        blocks.choose(trialID, from: app.trials)
    }

    private var film: FilmFile { FilmFile(engine: engine, repository: app.repository) }
    var session: AVCaptureSession { engine.session }
    var isRecording: Bool { phase == .recording }
    var isBusy: Bool { [.starting, .recording, .finishing].contains(phase) }
    /// At the net only 1× shows the feet large enough.
    var lens: CameraLens { app.settings.cameraPlace == .corner && app.settings.wideLens && CaptureEngine.hasUltraWide ? .ultraWide : .wide }
    /// The Watch's own word when it is there, the player's choice otherwise.
    var isOnWrongWrist: Bool { (app.link.status?.wrist ?? app.settings.watchWrist) != (recording?.info.racketHand ?? app.settings.racketHand) }

    /// There is none to wait for, or the player does without. A Watch that already records is never left out.
    var filmsWithoutWatch: Bool {
        if let recording { return recording.withoutWatch }
        return !app.link.isRecording && (skipsWatch || !app.link.availability.hasWatch)
    }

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
        let result = await camera.open(lens)
        // The screen was closed meanwhile: the camera must not come on again.
        guard current == visit else { return }
        if case .ready(let device) = result {
            picture.show(device)
            await engine.start()
        }
        guard current == visit else { return }
        switch result {
        case .ready: phase = .ready
        case .failed(let text): phase = .failed(text)
        case .denied(let isCamera):
            phase = .denied(camera: isCamera)
            return
        }
        monitor.start { [weak self] verdict in
            guard let self else { return }
            self.keeper.follow(verdict, self.monitor.conditions)
        }
        ScreenAwake.set("camera", true)
        await watch.askPermission()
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

    /// Not once the lines are marked or the film runs: a turned picture would no longer match them.
    private func turnFilm(_ angle: CGFloat) {
        if camera.calibration == nil, !isBusy { engine.setRotation(angle) }
    }

    // MARK: Set-up

    func changeLens(_ lens: CameraLens) async {
        guard phase == .ready, lens != self.lens else { return }
        app.settings.wideLens = lens == .ultraWide
        camera.forgetFraming()
        await open()
    }

    func stand(_ place: CameraPlace) async {
        guard phase == .ready, place != app.settings.cameraPlace else { return }
        let before = lens
        app.settings.cameraPlace = place
        camera.moved()
        if lens != before { await open() }
    }

    func useCalibration(_ record: CalibrationRecord) async {
        camera.use(record)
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
        let withoutWatch = filmsWithoutWatch
        phase = .starting
        // The blocks of a trial are strokes of the Watch.
        if withoutWatch { blocks.choose(nil) }
        if let wrist = app.link.status?.wrist { app.settings.watchWrist = wrist }
        let known = withoutWatch ? nil : await sessionOnTheWatch()
        let info = known ?? app.settings.newSession(phoneModel: Device.model, drill: drill)
        let plan = FilmFile.Plan(device: .thisPhone(id: app.settings.deviceID), keeps: app.settings.keepsPlaysOnly ? .plays : .all, withoutWatch: withoutWatch)
        recording = Recording(info: info, withoutWatch: withoutWatch, kept: plan.keeps == .plays ? 0 : nil)
        keeper.prepare()
        do {
            try await camera.lockForFilming()
            try await film.open(info, isKnown: known != nil, calibration: camera.calibration, plan: plan)
        } catch {
            Log.fail(.capture, "start filming", error)
            keeper.end()
            recording = nil
            phase = .ready
            self.error = "Chưa bắt đầu quay được. " + ErrorText.advice(error)
            return
        }
        Log.note(.session, (known == nil ? "filming" : "filming again") + ", \(lens.rawValue) lens, keeps \(plan.keeps.rawValue)" + (withoutWatch ? ", no Watch" : ""))
        recording?.startedAt = Date()
        phase = .recording
        do {
            // Without this the system mutes every tap and alarm while the microphone is in use.
            try AVAudioSession.sharedInstance().setAllowHapticsAndSystemSoundsDuringRecording(true)
        } catch {
            Log.fail(.capture, "allow alarms while recording", error)
        }
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        if !withoutWatch {
            app.link.onBlock = { [weak self] press in Task { await self?.take(press) } }
            app.link.onSwings = { [weak self] in self?.engine.take($0) }
            watch.begin(info)
        }
        keeper.begin()
        let film = film
        timekeeper = Task {
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(30))
                if !Task.isCancelled { await film.noteTime(info.sessionID) }
            }
        }
    }

    /// The Watch is still recording a session this phone films: the app was closed or stopped in between. One the Watch started alone has no
    /// phone in it, though its first files may be here; that film gets a session of its own and is joined with it afterwards.
    private func sessionOnTheWatch() async -> SessionInfo? {
        guard app.link.isRecording, let id = app.link.status?.sessionID else { return nil }
        return (try? await app.repository.info(id)).flatMap { $0?.phoneModel == nil ? nil : $0 }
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
        keeper.end()
        timekeeper?.cancel()
        app.link.onBlock = nil
        app.link.onSwings = nil
        await finishBlock()
        let trial = blocks.played(in: id)
        blocks.choose(nil)
        if let reason { push(camera: .stopped, reason: reason, stored: true) }
        let closed = await film.close(dropped: recording?.dropped ?? 0, hasWatch: !filmsWithoutWatch)
        if !closed.hasFilmed { UINotificationFeedbackGenerator().notificationOccurred(.error) }
        let notes = ([reason].compactMap { $0 } + closed.notes).joined(separator: " ")
        let note = notes.isEmpty ? nil : notes
        // After the video, so closing the file never waits for the Watch.
        if reason == nil { await stopWatch() }
        await film.noteEnd(of: id, closed, note: note)
        let finalID = await app.recordingFinished(id)
        let watchID = try? await app.repository.work(finalID).watchSessionID
        phase = .finished(Finished(sessionID: finalID, hasFilmed: closed.hasFilmed, note: note, watchSessionID: watchID, trial: trial))
        close()
    }

    /// The Watch goes on after the camera stopped by itself, until the player says so here or there.
    func stopWatch() async {
        guard let recording, !recording.withoutWatch else { return }
        let id = recording.info.sessionID
        push(wantsRecording: false, camera: .stopped, stored: true)
        await watch.stopWatch(id)
    }

    /// The next film of an unfinished trial goes on with it.
    func prepareNext() async {
        if case .finished(let last) = phase { blocks.choose(last.trial?.id, from: app.trials) }
        recording = nil
        consentGiven = false
        drill = ""
        skipsWatch = false
        camera.forgetFraming()
        await open()
    }

    /// The film may have been joined with the Watch's own session since it was closed.
    func currentID(of finished: Finished) -> String {
        if app.sessions?.contains(where: { $0.id == finished.sessionID }) == true { return finished.sessionID }
        return finished.watchSessionID ?? finished.sessionID
    }

    // MARK: The camera stops by itself

    private func handle(_ event: CaptureEngine.Event) {
        switch event {
        case .dropped(let count): recording?.dropped = count
        case .kept(let seconds): recording?.kept = seconds
        case .interrupted(let reason): keeper.interrupted(reason)
        case .resumed: keeper.resumed()
        case .cameraFailed:
            engine.cancelSnapshots()
            if phase == .ready { phase = .failed("Camera gặp lỗi. " + ErrorText.advice(nil)) }
            Task { await keeper.cameraFailed() }
        case .writerFailed(let isFull): keeper.writerFailed(isFull: isFull)
        }
    }

    private func follow(_ event: CameraKeeper.Event) {
        switch event {
        case .paused(let reason):
            // Bright again, to be seen from the court. A phone that is too hot stays dark.
            if reason != .heat { picture.setDimmed(false) }
            push(stored: true)
        case .changed: push(stored: true)
        case .gaveUp(let reason): Task { await stop(reason: reason) }
        }
    }

    func leftApp() {
        picture.setDimmed(false)
        guard isRecording else { return }
        // A little time to close the file.
        let time = UIApplication.shared.beginBackgroundTask(withName: "keep video")
        keeper.leftApp()
        Task {
            try? await Task.sleep(for: .seconds(5))
            UIApplication.shared.endBackgroundTask(time)
        }
    }

    // MARK: The Watch

    private func push(wantsRecording: Bool = true, camera: PhoneState.Camera? = nil, reason: String? = nil, stored: Bool) {
        guard let recording, !recording.withoutWatch else { return }
        let camera = camera ?? (keeper.pause == nil ? .filming : .paused)
        app.link.push(PhoneState(session: recording.info, wantsRecording: wantsRecording, camera: camera, reason: reason ?? keeper.pause?.reason ?? "",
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
        engine.setBlock(since: blocks.current?.startedAt)
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        push(stored: true)
    }

    func finishBlock(at time: Double? = nil) async {
        guard let id = recording?.info.sessionID else { return }
        defer { engine.setBlock(since: blocks.current?.startedAt) }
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
        engine.setBlock(since: blocks.current?.startedAt)
        push(stored: true)
    }
}
