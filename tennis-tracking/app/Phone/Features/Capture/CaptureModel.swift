import AudioToolbox
@preconcurrency import AVFoundation
import Observation
import TennisCore
import UIKit

/// The camera screen: opening the camera and one recording from Start to the closed file. What is prepared before is in `CameraSetup`,
/// a camera that stops by itself in `CameraKeeper`, a phone that was moved in `MoveGuard`, the Watch in `WatchCaller`, the trial in `TrialBlocks`.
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
        /// As they were at Start, whatever is changed in the settings since.
        var options: CaptureOptions
        /// Seconds kept so far; `nil` when everything is.
        var kept: Double?
        /// `nil` until the film runs.
        var hold: FilmingHold?
        /// From here to now is what was filmed: the breaks of the player move it.
        var startedAt: Date?
        var dropped = 0
        /// Another part of the film could follow.
        var hasRoomForParts = true
        /// In a pause: something was filmed before it.
        var hasClosedFilm = false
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
    /// The one that could go on, see `ReopenRule`.
    private(set) var lastFilm: LastFilm?
    /// The player paused and plays on.
    private(set) var reminder = PausedPlay()
    /// What the camera screen says about people and balls; `nil` while nothing is looked for.
    private(set) var senses: SenseReport?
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
    @ObservationIgnored private(set) lazy var moves = MoveGuard(engine: engine) { [weak self] in await self?.noteMove(from: $0, settled: $1) }
    // Made when first used: SwiftUI builds a model for every redraw of the parent and keeps only the first.
    @ObservationIgnored private(set) lazy var engine = CaptureEngine { [weak self] event in
        Task { @MainActor in self?.handle(event) }
    }
    /// Notes how long the film is while it runs.
    @ObservationIgnored private var timekeeper: Task<Void, Never>?
    /// On the clock of the film.
    @ObservationIgnored private var swings = SwingLog()
    @ObservationIgnored var screen = ScreenRest()
    /// The time the system gives to close the film after the app was left.
    @ObservationIgnored private var closing = UIBackgroundTaskIdentifier.invalid
    /// Changes when the screen is opened or closed, so that an opening still under way knows that it is out of date.
    @ObservationIgnored private var visit = 0

    init(app: AppModel, trialID: String? = nil) {
        self.app = app
        blocks = TrialBlocks(repository: app.repository) { [weak app] in await app?.save($0) }
        blocks.choose(trialID, from: app.trials)
    }

    var options: CaptureOptions { recording?.options ?? app.settings.capture }
    private var film: FilmFile { FilmFile(engine: engine, repository: app.repository) }
    var session: AVCaptureSession { engine.session }
    var isRecording: Bool { phase == .recording }
    var isBusy: Bool { [.starting, .recording, .finishing].contains(phase) }
    /// The camera is off because the player wants it so, or about to be back.
    var isHeld: Bool { keeper.pause == .player || keeper.isOpening }
    /// Not in a block of a trial: its strokes would lack their picture.
    var canPause: Bool { isRecording && !isHeld && recording?.hasRoomForParts == true && blocks.current?.startedAt == nil }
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
        moves.forget()
        app.analysis.hold("camera")
        // A film left open by the last launch must be closed before a new one can go on with it.
        await app.recovery?.value
        await findLastFilm()
        guard current == visit else { return }
        let result = await camera.open(lens)
        // The screen was closed meanwhile: the camera must not come on again.
        guard current == visit else { return }
        if case .ready(let device) = result {
            picture.show(device)
            useOptions()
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
        watchOver()
        await watch.askPermission()
    }

    /// Before Start every change of the settings counts at once; a film goes on as it began.
    func useOptions() {
        guard !isBusy else { return }
        monitor.framesPerSecond = options.framesPerSecond
        senses = nil
        engine.use(options)
    }

    private func watchOver() {
        monitor.start { [weak self] verdict in
            guard let self else { return }
            self.keeper.follow(verdict, self.monitor.conditions)
        }
        ScreenAwake.set("camera", true)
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
        if !isBusy { camera.turn(to: angle) }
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

    // MARK: Recording

    func start() async {
        guard setup().blocker == nil else { return }
        let withoutWatch = filmsWithoutWatch
        phase = .starting
        let known = withoutWatch ? nil : await sessionOnTheWatch()
        if let wrist = app.link.status?.wrist { app.settings.watchWrist = wrist }
        await begin(known ?? app.settings.newSession(phoneModel: Device.model, drill: drill), isKnown: known != nil, withoutWatch: withoutWatch,
                    lines: camera.calibration.map(FilmFile.Lines.marked) ?? (known == nil ? .same : .unknown))
    }

    /// Goes on with the session that was stopped last.
    func reopen() async {
        guard !isBusy, canReopen(now: Date()), let last = lastFilm, phase != .ready || setup().canReopenNow else { return }
        var lines = camera.calibration.map(FilmFile.Lines.marked) ?? .unknown
        let before = phase
        phase = .starting
        if case .finished(let finished) = before {
            // Since the Stop the camera was only switched off, so its lens, its focus and the lines are still what they were.
            lines = .same
            blocks.choose(finished.trial?.id, from: app.trials)
            visit += 1
            app.analysis.hold("camera")
            await engine.start()
            watchOver()
        }
        await begin(last.info, isKnown: true, withoutWatch: last.isWithoutWatch, lines: lines)
    }

    func canReopen(now: Date) -> Bool {
        guard let lastFilm else { return false }
        let word = app.link.status.flatMap { status in app.link.statusDate.map { (status: status, heardAt: $0.timeIntervalSince1970) } }
        return ReopenRule(lastFilm, watch: word, freeBytes: monitor.conditions.freeBytes, now: now.timeIntervalSince1970) == .offer
    }

    /// Again when the film was joined with the Watch's own session, which has another name.
    func findLastFilm() async {
        do { lastFilm = try await app.repository.lastFilm() } catch { Log.fail(.session, "look for the last film", error) }
    }

    /// `isKnown`: the session is on this phone already.
    private func begin(_ info: SessionInfo, isKnown: Bool, withoutWatch: Bool, lines: FilmFile.Lines) async {
        // The blocks of a trial are strokes of the Watch.
        if withoutWatch { blocks.choose(nil) }
        let options = app.settings.capture
        let plan = FilmFile.Plan(device: .thisPhone(id: app.settings.deviceID, framesPerSecond: options.framesPerSecond), options: options,
                                 withoutWatch: withoutWatch)
        recording = Recording(info: info, withoutWatch: withoutWatch, options: options)
        reminder.resume()
        swings = SwingLog()
        keeper.prepare()
        do {
            try await camera.lockForFilming()
            var record: FilmRecord?
            if isKnown {
                try await app.analysis.whilePaused(info.sessionID) { record = try await film.open(info, isKnown: true, lines: lines, plan: plan) }
            } else {
                record = try await film.open(info, isKnown: false, lines: lines, plan: plan)
            }
            recording?.hold = record.map(FilmingHold.init)
            // A session that goes on keeps its own.
            if let options = record?.options { recording?.options = options }
            monitor.framesPerSecond = self.options.framesPerSecond
            if self.options.thinsFilm { recording?.kept = 0 }
            moves.begin(at: record?.toT ?? engine.now(), marked: camera.marked)
        } catch {
            Log.fail(.capture, "start filming", error)
            keeper.end()
            recording = nil
            phase = .ready
            self.error = "Chưa bắt đầu quay được. " + ErrorText.advice(error)
            return
        }
        Log.note(.session, (isKnown ? "filming again" : "filming") + ", \(lens.rawValue) lens, \(self.options.framesPerSecond) fps, keeps \(self.options.keeps.rawValue)" + (withoutWatch ? ", no Watch" : ""))
        setClock()
        screen = ScreenRest()
        phase = .recording
        // Another one is the last from now on; it is looked up after Stop.
        lastFilm = nil
        do {
            // Without this the system mutes every tap and alarm while the microphone is in use.
            try AVAudioSession.sharedInstance().setAllowHapticsAndSystemSoundsDuringRecording(true)
        } catch {
            Log.fail(.capture, "allow alarms while recording", error)
        }
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        if !withoutWatch {
            app.link.onBlock = { [weak self] press in Task { await self?.take(press) } }
            app.link.onSwings = { [weak self] in self?.hear($0) }
            watch.begin(info, isKnown: isKnown)
        }
        keeper.begin()
        timekeeper = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(30))
                if !Task.isCancelled { await self?.noteTime() }
            }
        }
    }

    /// At every change of the breaks. The parts of the film count along with it.
    private func setClock() {
        guard let recording, let hold = recording.hold else { return }
        self.recording?.startedAt = Date().addingTimeInterval(-hold.filmed(at: engine.now()))
        self.recording?.hasRoomForParts = VideoParts.next(in: app.repository.folder(recording.info.sessionID)) != nil
    }

    private func noteTime() async {
        if let recording, let hold = recording.hold { await film.noteTime(recording.info.sessionID, hold) }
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
        moves.end()
        timekeeper?.cancel()
        app.link.onBlock = nil
        app.link.onSwings = nil
        await finishBlock()
        let trial = blocks.played(in: id)
        blocks.choose(nil)
        if let reason { push(camera: .stopped, reason: reason, stored: true) }
        // Before the film is closed: from then on the engine no longer knows its clock.
        await noteTime()
        let closed = await film.close(dropped: recording?.dropped ?? 0, hasWatch: !filmsWithoutWatch)
        // A session that went on has the film from before.
        let hasFilmed = closed.hasFilmed || !VideoParts.films(in: app.repository.folder(id)).isEmpty
        if !hasFilmed { UINotificationFeedbackGenerator().notificationOccurred(.error) }
        let notes = ([reason].compactMap { $0 } + closed.notes).joined(separator: " ")
        let note = notes.isEmpty ? nil : notes
        // After the video, so closing the file never waits for the Watch.
        if reason == nil { await stopWatch() }
        await film.noteEnd(of: id, closed, note: note)
        if closed.hasFilmed { await moves.lookBack(in: app.repository.folder(id)) }
        let finalID = await app.recordingFinished(id)
        let watchID = try? await app.repository.work(finalID).watchSessionID
        let told = [note, moves.note?.afterStop].compactMap { $0 }.joined(separator: " ")
        phase = .finished(Finished(sessionID: finalID, hasFilmed: hasFilmed, note: told.isEmpty ? nil : told, watchSessionID: watchID, trial: trial))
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

    // MARK: Pause

    /// The camera is really off until `goOn`, which spares the battery and lets the phone cool. The Watch records on.
    func pause() async {
        guard canPause, let id = recording?.info.sessionID else { return }
        Log.note(.session, "paused by the player")
        recording?.hold?.pause(at: engine.now())
        reminder.pause(at: Date().timeIntervalSince1970)
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        await keeper.hold()
        await noteTime()
        recording?.hasClosedFilm = !VideoParts.films(in: app.repository.folder(id)).isEmpty
    }

    func goOn() async {
        guard isRecording, keeper.pause == .player else { return }
        switch monitor.verdict {
        case .stop(let reason): return error = "Chưa quay tiếp được. \(reason)."
        case .pause(let pause): return error = "Chưa quay tiếp được vì \(pause.reason)."
        case .fine, .warn: break
        }
        Log.note(.session, "going on")
        reminder.resume()
        await keeper.goOn()
        // Stop was pressed while the camera opened: the Watch must not hear that filming goes on.
        guard isRecording else { return }
        recording?.hold?.resume(at: engine.now())
        setClock()
        push(stored: true)
        await noteTime()
        if recording?.withoutWatch == false { await watch.goOn() }
    }

    /// What was filmed so far, for a look at it in a pause.
    func closedFilms() async -> [ClosedFilm] {
        guard keeper.pause == .player, let id = recording?.info.sessionID else { return [] }
        let (folder, times) = (app.repository.folder(id), swings.times)
        return await Task.detached { ClosedFilm.all(in: folder, swings: times) }.value
    }

    private func hear(_ recent: RecentSwings) {
        engine.take(recent)
        let unix = Date().timeIntervalSince1970
        let ahead = engine.now() - unix
        swings.add(recent.times.map { $0 + ahead })
        guard keeper.pause == .player, reminder.add(recent.times, now: unix) else { return }
        picture.setDimmed(false)
        UINotificationFeedbackGenerator().notificationOccurred(.warning)
        // Softer than the alarm: knocking balls about in a break is fine.
        AudioServicesPlayAlertSound(1007)
    }

    // MARK: The camera stops by itself

    private func handle(_ event: CaptureEngine.Event) {
        switch event {
        case .dropped(let count): recording?.dropped = count
        case .kept(let seconds): recording?.kept = seconds
        case .sensed(let report): senses = report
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
            moves.leave()
            push(stored: true)
        case .changed:
            if keeper.pause == nil { moves.comeBack() } else { moves.leave() }
            push(stored: true)
        case .wentOn:
            setClock()
            moves.comeBack()
            push(stored: true)
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            // The sound with which the system begins a video: the first picture is in the film.
            AudioServicesPlaySystemSound(1117)
        case .gaveUp(let reason): Task { await stop(reason: reason) }
        }
    }

    func leftApp() {
        picture.setDimmed(false)
        guard isRecording else { return }
        endClosing()
        closing = UIApplication.shared.beginBackgroundTask(withName: "keep video") { [weak self] in self?.endClosing() }
        keeper.leftApp()
        Task {
            await engine.whenClosed()
            endClosing()
        }
    }

    private func endClosing() {
        guard closing != .invalid else { return }
        UIApplication.shared.endBackgroundTask(closing)
        closing = .invalid
    }

    // MARK: The Watch

    func push(wantsRecording: Bool = true, camera: PhoneState.Camera? = nil, reason: String? = nil, stored: Bool) {
        guard let recording, !recording.withoutWatch else { return }
        let camera = camera ?? (keeper.pause == nil && !keeper.isOpening ? .filming : .paused)
        app.link.push(PhoneState(session: recording.info, wantsRecording: wantsRecording, camera: camera, reason: reason ?? keeper.pause?.reason ?? "",
                                 byPlayer: camera == .paused && isHeld, moved: moves.isMoved, resume: watch.mustResume,
                                 block: wantsRecording && isRecording && !isHeld ? blocks.cue : nil), stored: stored)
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
            // In a break the player may stop the Watch too; going on calls it again.
            guard !isHeld else { return }
            picture.setDimmed(false)
            UINotificationFeedbackGenerator().notificationOccurred(.error)
            // An alarm sound of the system, with vibration.
            AudioServicesPlayAlertSound(1005)
        }
    }

    // MARK: Trial blocks

    func beginBlock() {
        guard isRecording, !isHeld, blocks.current != nil, blocks.current?.startedAt == nil else { return }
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
        // Pressed on the Watch just before the pause; the block has not begun then.
        guard !isHeld else { return push(stored: true) }
        if let end = blocks.take(press, now: engine.now(), unix: Date().timeIntervalSince1970) { await finishBlock(at: end) }
        engine.setBlock(since: blocks.current?.startedAt)
        push(stored: true)
    }
}
