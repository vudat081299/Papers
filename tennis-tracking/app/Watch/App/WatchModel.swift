import Foundation
import Observation
import TennisCore
import WatchKit

/// What the screens show, and the order of things: who may start, what is said on the wrist, when files are sent.
@MainActor
@Observable
final class WatchModel {
    enum Phase: Equatable { case launching, ready, starting, recording, saving }
    enum Page: Hashable { case ready, over, sync }

    private(set) var phase = Phase.launching
    private(set) var recording: Recording?
    /// The last session, until the next one starts.
    private(set) var finished: FinishedSession?
    private(set) var problem: RecorderProblem?
    private(set) var notice: String?
    private(set) var device = DeviceStatus()
    private(set) var isPhoneReachable = false
    /// The system has not asked the player yet. The first screen says why before it does.
    private(set) var needsPermission = false
    private(set) var profile = PlayerProfile.load()
    var page = Page.ready
    let outbox: Outbox

    private var phone = PhoneSide()
    /// `nil` once it is too late to go on with it.
    private var last: LastSession?
    @ObservationIgnored private let store: SessionStore
    @ObservationIgnored private let link = PhoneLink()
    @ObservationIgnored private lazy var recorder = Recorder(store: store) { [weak self] in
        Task { await self?.stop(because: .workoutInterrupted) }
    }
    @ObservationIgnored private(set) lazy var claps = ClapPrompt(recorder: recorder)
    @ObservationIgnored private(set) lazy var ask = PhoneAsk(link: link)
    @ObservationIgnored private var hasLaunched = false

    init() {
        let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        store = SessionStore(root: documents.appendingPathComponent("Sessions", isDirectory: true))
        outbox = Outbox(store: store, sender: link)
    }

    // MARK: - Launch

    func launch() async {
        guard !hasLaunched else { return }
        hasLaunched = true
        device = .current()
        await resumeInterrupted()
        if phase != .recording { await recorder.closeOrphan() }
        if await !outbox.refresh().isEmpty { notice = "Buổi ghi trước bị ngắt giữa chừng. App đã giữ lại phần đã ghi." }
        needsPermission = await recorder.needsPermission()
        await findLast()
        if phase == .launching { phase = .ready }
        // Only now can a Start from the iPhone be answered.
        link.activate { [weak self] event in
            Task { @MainActor in await self?.handle(event) }
        }
        Task {
            while !Task.isCancelled {
                await tick()
                try? await Task.sleep(for: .seconds(TennisConfig.statusIntervalSeconds))
            }
        }
    }

    /// After a crash or a kill during play: go on with the same session without being asked.
    private func resumeInterrupted() async {
        guard isIdle, let info = await Recorder.interrupted(in: store), isIdle,
              await record(info, resuming: true, canAsk: false).ok else { return }
        notice = "App vừa bị ngắt và đang ghi tiếp buổi này. Đoạn bị ngắt không có số đo."
    }

    private var isIdle: Bool { phase == .launching || phase == .ready }

    /// The iPhone opened this app through HealthKit. The session comes over WatchConnectivity, as a message or as the stored state.
    func phoneAsked() async {
        await launch()
        let deadline = Date().addingTimeInterval(RecorderLimits.phoneRequestTimeout)
        while isIdle, Date() < deadline {
            if phase == .ready, let session = phone.awaitedSession, !exists(session.sessionID) {
                _ = await start(from: session, byPlayer: false)
                return
            }
            try? await Task.sleep(for: .milliseconds(250))
        }
    }

    private func exists(_ id: String) -> Bool { FileManager.default.fileExists(atPath: store.directory(id).path) }

    func becameActive() {
        guard hasLaunched, phase != .launching else { return }
        device = .current()
        Task {
            // A first try from the background can fail, because a workout may only start on screen.
            await resumeInterrupted()
            await outbox.send()
        }
    }

    /// The Watch wakes the app in the background to deliver an ack or a finished transfer.
    func receivePendingContent() async {
        await launch()
        for _ in 0..<50 where link.hasContentPending {
            try? await Task.sleep(for: .milliseconds(200))
        }
        await outbox.refresh()
    }

    func askPermission() async {
        await recorder.askPermission()
        // Whatever the answer: Start works or says what is missing.
        needsPermission = false
        if problem == .healthNotAsked { problem = nil }
    }

    func updateProfile(_ new: PlayerProfile) {
        guard new != profile else { return }
        profile = new
        new.save()
    }

    func dismissProblem() { problem = nil }
    func dismissNotice() { notice = nil }

    /// Strokes are read from the racket wrist, so this must be said before play.
    var isOnWrongWrist: Bool { DeviceStatus.wrist != (recording?.info.racketHand ?? profile.racketHand) }

    // MARK: - Start

    func start() async {
        if let session = joinable {
            _ = await start(from: session, byPlayer: true)
            return
        }
        guard phase == .ready else { return }
        _ = await record(SessionInfo(playerID: profile.playerID, racketHand: profile.racketHand, watchWrist: DeviceStatus.wrist),
                         resuming: false, canAsk: true)
    }

    /// While the iPhone films, Start joins its session instead of making a second one.
    /// One without a camera that was stopped is over: nothing there waits for more of it.
    /// One the iPhone had before and this Watch lost gets no second beginning; the wrist then records on its own.
    private var joinable: SessionInfo? {
        guard let session = phone.openSession,
              exists(session.sessionID) ? phone.films(session.sessionID) : !phone.hasFromBefore(session.sessionID) else { return nil }
        return session
    }

    /// Start here makes a session with a film.
    var willHaveFilm: Bool { joinable.map { phone.films($0.sessionID) } ?? false }

    private func start(from remote: SessionInfo, byPlayer: Bool, resume: Bool = false) async -> LinkReply {
        if remote.sessionID == recording?.info.sessionID {
            if phase == .recording { return LinkReply(ok: true) }
            if phase == .starting { return LinkReply(ok: false, reason: "Watch đang bắt đầu…") }
        }
        guard phase == .ready else { return LinkReply(ok: false, reason: "Watch đang bận với một buổi khác.") }
        if resume, !exists(remote.sessionID) {
            return LinkReply(ok: false, reason: "Watch không còn giữ buổi này.", code: LinkReply.gone)
        }
        if let state = (try? store.read(RecordingState.self, RecordingState.fileName, session: remote.sessionID)) ?? nil,
           !state.mayGoOn(byPlayer: byPlayer) {
            return LinkReply(ok: false, reason: "Bạn đã bấm Stop trên Watch. Muốn ghi tiếp buổi này thì bấm Thử lại.")
        }
        let resuming = exists(remote.sessionID)
        let reply = await record(remote, resuming: resuming, canAsk: false)
        guard reply.ok else { return reply }
        // An older session may have another hand than the one chosen now, and the iPhone tells that one only once.
        if profile.isUnknown { updateProfile(PlayerProfile(playerID: remote.playerID, racketHand: remote.racketHand)) }
        // Only the clock of a camera needs the claps. A session that goes on has had them.
        if !resuming, phone.films(remote.sessionID), !phone.isPaused(during: remote.sessionID) { claps.begin() }
        endClapsIfNeeded()
        return reply
    }

    private func record(_ given: SessionInfo, resuming: Bool, canAsk: Bool) async -> LinkReply {
        var info = given
        info.watchModel = Device.model
        // Only the Watch knows this; the iPhone sends what the player once chose there.
        info.watchWrist = DeviceStatus.wrist
        let before = problem
        phase = .starting
        problem = nil
        notice = nil
        recording = Recording(info: info)
        phone.forgetBlock()
        // Otherwise an iPhone that asks again and again takes the refusals for a reason and gives up.
        sendStatus()
        do {
            device = .current()
            try await recorder.checkBeforeStart(device, canAsk: canAsk)
            try await begin(info, resuming: resuming)
        } catch {
            recording = nil
            return refuse(error, before: before)
        }
        recording?.startedAt = resuming ? info.startedDate ?? Date() : Date()
        phase = .recording
        finished = nil
        Log.note(.session, (resuming ? "recording again" : "recording") + ", wrist \(info.watchWrist.rawValue), racket \(info.racketHand.rawValue)")
        play(isOnWrongWrist ? .failure : .start)
        updateCamera()
        updateLive()
        if recording?.stopAsked == true || phone.hasStopped(info.sessionID) {
            await stopForPhone()
            return LinkReply(ok: false, reason: "Đã dừng vì bạn bấm Stop trên iPhone.")
        }
        sendStatus()
        return LinkReply(ok: true)
    }

    private func begin(_ info: SessionInfo, resuming: Bool) async throws {
        // Before the folder exists, so that a transfer event does not take it for an abandoned session.
        await outbox.setRecording(info.sessionID)
        do {
            let marks = try await recorder.begin(info, resuming: resuming) { [outbox] chunk in
                Task { await outbox.send(chunk, of: info) }
            } onProgress: { [weak self] progress in
                Task { @MainActor in self?.received(progress) }
            } onFailure: { [weak self] problem in
                Task { @MainActor in await self?.writingFailed(problem) }
            }
            if let failure = recording?.earlyFailure { throw failure }
            recording?.marks = marks
        } catch {
            await recorder.abandon()
            if !resuming { try? store.delete(session: info.sessionID) }
            await outbox.setRecording(nil)
            if resuming { await outbox.refresh() }
            throw error
        }
    }

    private func refuse(_ error: Error, before: RecorderProblem?) -> LinkReply {
        let reason = error as? RecorderProblem ?? .workoutFailed
        Log.fail(.session, "start: \(reason)", nil)
        problem = reason
        phase = .ready
        // The iPhone asks again every few seconds; once on the wrist is enough.
        if reason != before { play(.failure) }
        sendStatus()
        return LinkReply(ok: false, reason: reason.message)
    }

    // MARK: - While recording

    /// `false` when nothing was recorded to mark.
    @discardableResult
    func mark() -> Bool {
        guard phase == .recording, let time = recorder.mark() else { return false }
        recording?.marks.append(time)
        // `.click` is too faint for an arm that has just swung.
        play(.directionUp)
        return true
    }

    /// Worst first.
    var issues: [RecordingIssue] {
        guard let recording else { return [] }
        return RecordingIssue.all(progress: recording.progress, isStalled: recording.isStalled, camera: recording.cameraWarning,
                                  isBatteryLow: device.isBatteryLow, isOnOtherWrist: isOnWrongWrist)
    }

    private var troubles: [WatchTrouble] {
        if recording != nil { return issues.compactMap(WatchTrouble.init) }
        return [device.isBatteryLow ? .batteryLow : nil, device.isStorageLow ? .storageLow : nil].compactMap { $0 }
    }

    private func received(_ progress: RecordingProgress) {
        guard phase == .starting || phase == .recording, let hasJustStalled = recording?.take(progress) else { return }
        remindOfPause()
        if hasJustStalled, phase == .recording {
            Log.fail(.sensor, "no samples for \(Int(progress.secondsWithoutSamples)) s", recorder.sensorError)
            play(.failure)
        }
        endClapsIfNeeded()
    }

    private func endClapsIfNeeded() {
        if PlayFace.endsClaps(block: block, issues: issues) { claps.end() }
    }

    private func writingFailed(_ problem: RecorderProblem) async {
        if phase == .starting { recording?.earlyFailure = problem }
        await stop(because: problem)
    }

    private func tick() async {
        device = .current()
        isPhoneReachable = link.isReachable
        outbox.checkForStall()
        dropLastWhenLate()
        sendStatus()
        guard phase == .recording else { return }
        if let press = phone.press { link.send(.block(press)) }
        updateCamera()
        updateLive()
        if device.isBatteryLow, recording?.hasWarnedBattery == false {
            recording?.hasWarnedBattery = true
            play(.notification)
        }
        if let free = device.freeBytes, free < RecorderLimits.minFreeBytesToContinue { await stop(because: .storageFull) }
    }

    // MARK: - The iPhone's side

    private func handle(_ event: PhoneLink.Event) async {
        switch event {
        case .activated, .reachabilityChanged:
            isPhoneReachable = link.isReachable
            await outbox.send()
        case .start(let info, let byPlayer, let resume, let answer):
            phone.forgetStop(of: info.sessionID)
            answer(await start(from: info, byPlayer: byPlayer, resume: resume))
        case .stop(let id, let answer):
            await answerStop(of: id, answer)
        case .phone(let state, let stored):
            guard phone.hear(state, stored: stored, at: recorder.now) else { return }
            updateCamera()
            updateLive()
            endClapsIfNeeded()
            if phase == .recording, let recording, phone.hasStopped(recording.info.sessionID) { await stopForPhone() }
        case .player(let player):
            updateProfile(PlayerProfile(playerID: player.playerID, racketHand: player.racketHand))
        case .resend(let id):
            Log.note(.transfer, "the iPhone asks for the files again")
            await outbox.sendAgain(id)
        case .acknowledged(let ack):
            await outbox.acknowledge(ack)
        case .fileFinished(let metadata, let delivered):
            await outbox.finished(metadata, delivered: delivered)
        }
    }

    private func answerStop(of id: String, _ answer: PhoneLink.Answer) async {
        let isThisSession = recording?.info.sessionID == id
        if isThisSession, phase == .starting {
            recording?.stopAsked = true
            answer(LinkReply(ok: true))
        } else if isThisSession, phase == .recording {
            answer(LinkReply(ok: true))
            await stopForPhone()
        } else {
            answer(LinkReply(ok: false, reason: "Watch không đang ghi buổi này."))
        }
    }

    private func stopForPhone() async {
        let isAskedHere = ask.waiting == .stop
        await stop(because: nil)
        finished?.isByPhone = !isAskedHere
        if problem == nil, !isAskedHere { notice = "Đã dừng vì bạn bấm Stop trên iPhone." }
    }

    /// `isOver`: the files are closed, though the screen still says that it saves.
    private func sendStatus(isOver: Bool = false) {
        // Without the permission a Start from the iPhone fails, so the iPhone has to say so before it.
        let problem = problem ?? (needsPermission && recorder.isMissingWorkoutPermission ? .healthNotAsked : nil)
        link.send(.status(WatchStatus(phase: isOver ? .ready : phase, recording: isOver ? nil : recording, problem: problem, battery: device.battery,
                                      queued: outbox.waitingFiles, now: recorder.now, last: last, troubles: isOver ? [] : troubles)))
    }

    private func updateCamera() {
        updatePhoneNote()
        guard let recording else { return }
        let old = recording.cameraWarning
        let new = phone.warning(during: recording.info.sessionID)
        guard new != old else { return }
        self.recording?.cameraWarning = new
        guard phase == .recording else { return }
        Log.note(.session, "iPhone camera: \(new.map { "\($0)" } ?? "films")")
        switch new {
        case .paused, .stopped: play(.failure)
        case .silent: play(.notification)
        case nil: if old != .silent, phoneNote == nil { play(.success) }
        }
    }

    /// Calm news of the iPhone, for one line of the first page.
    enum PhoneNote {
        case paused, playsOn, moved
        /// Said once, at the beginning: only the Watch records.
        case absent

        /// `playsOn` is a pause too, one that was forgotten.
        var isPause: Bool { self == .paused || self == .playsOn }
    }

    var phoneNote: PhoneNote? {
        guard let recording else { return nil }
        if phone.isPaused(during: recording.info.sessionID) { return recording.paused.hasReminded ? .playsOn : .paused }
        if phone.hasMoved(during: recording.info.sessionID) { return .moved }
        let isNew = recording.startedAt.map { Date().timeIntervalSince($0) < RecorderLimits.absentNoteSeconds } ?? false
        return isNew && !hasPhoneCamera ? .absent : nil
    }

    private func updatePhoneNote() {
        guard let id = recording?.info.sessionID else { return }
        if phone.isPaused(during: id) {
            recording?.paused.pause(at: Date().timeIntervalSince1970)
            // Nobody films them.
            claps.end()
        } else if recording?.paused != PausedPlay() {
            recording?.paused.resume()
        }
        if ask.waiting == .goOn, !phone.isPaused(during: id) {
            ask.settle()
            // Anything else that keeps the camera off has its own alarm.
            if phone.warning(during: id) == nil { play(.success) }
        }
        let hasMoved = phone.hasMoved(during: id)
        if hasMoved, recording?.hasToldMoved == false, phase == .recording { play(.notification) }
        if recording?.hasToldMoved != hasMoved { recording?.hasToldMoved = hasMoved }
    }

    /// Who plays on while the camera is paused has most likely forgotten it.
    private func remindOfPause() {
        guard phase == .recording, let now = recorder.now, let recent = recording?.recentSwings else { return }
        let unix = Date().timeIntervalSince1970
        if recording?.paused.add(recent.moved(by: unix - now).times, now: unix) == true { play(.notification) }
    }

    var hasPhoneCamera: Bool { recording.map { phone.films($0.info.sessionID) } ?? false }

    /// The iPhone still has the session open, filming or not.
    var canStopPhone: Bool {
        if case .stopped = recording?.cameraWarning { return false }
        return hasPhoneCamera
    }

    /// Ends the pause of the camera. `updatePhoneNote` sees when it films.
    func goOnFilming() async {
        guard phase == .recording, let id = recording?.info.sessionID else { return }
        if await ask.send(.goOn, session: id) { ask.refuse(.goOn, "iPhone chưa mở được camera. Hãy xem trên iPhone.") }
    }

    /// The iPhone closes its film first and then stops this Watch, as with its own Stop.
    func stopBoth() async {
        guard phase == .recording, let id = recording?.info.sessionID else { return }
        // It has agreed, so only its last word got lost.
        if await ask.send(.stop, session: id) { await stop() }
    }

    private func updateLive() {
        guard phase == .recording, let id = recording?.info.sessionID else { return }
        let every = phone.watchesLive(id)
        recorder.setLive(every, session: id, over: link)
        outbox.setLive(every == nil ? nil : id)
    }

    // MARK: - The block of a trial

    var block: BlockCue? { recording.flatMap { phone.block(during: $0.info.sessionID) } }

    var blockPress: PhoneSide.Press { phone.blockPress }

    /// Swings since the running block began, `nil` when there is no true number.
    var blockSwings: Int? { recording.flatMap { $0.info.measuresSwing ? phone.blockStart.count(of: $0.progress.swings) : nil } }

    func pressBlock() {
        guard phase == .recording, let id = recording?.info.sessionID, let press = phone.pressBlock(during: id, at: recorder.now) else { return }
        endClapsIfNeeded()
        link.send(.block(press))
        play(press.end == nil ? .start : .stop)
    }

    // MARK: - Stop

    func stop() async { await stop(because: nil, byPlayer: true) }

    private func stop(because reason: RecorderProblem?, byPlayer: Bool = false) async {
        guard phase == .recording, var last = recording else { return }
        let id = last.info.sessionID
        claps.end()
        ask.settle()
        phase = .saving
        problem = reason
        // Who watches live should not wait for the next round.
        sendStatus()
        Log.note(.session, "stop: \(reason.map { "\($0)" } ?? "Stop pressed")")
        do {
            last.progress = try await recorder.finish(id, byPlayer: byPlayer)
        } catch {
            Log.fail(.writer, "close the recording", error)
            problem = .saveFailed
        }
        play(problem == nil ? .stop : .failure)
        await outbox.setRecording(nil)
        await outbox.send()
        await findLast()
        // The system may suspend the app as soon as the workout is over, and without this word the iPhone does not offer to go on.
        sendStatus(isOver: true)
        await recorder.endWorkout()
        recording = nil
        phone.forgetBlock()
        if last.progress.sampleCount > 0 { finished = FinishedSession(id: id, summary: last.summary) }
        phase = .ready
        // The list says what went wrong.
        page = problem == nil && finished != nil ? .over : .sync
        sendStatus()
    }

    // MARK: - Going on

    var canGoOn: Bool {
        guard phase == .ready, let last, let finished, last.info.sessionID == finished.id else { return false }
        return last.canGoOnHere(isFilmed: phone.films(finished.id), stoppedByPhone: finished.isByPhone)
    }

    func goOn() async {
        dropLastWhenLate()
        guard canGoOn, let last else { return }
        phone.goOn(with: last.info.sessionID)
        // What went wrong is said below Start.
        if await !record(last.info, resuming: true, canAsk: false).ok { page = .ready }
    }

    private func findLast() async {
        let store = store
        last = await Task.detached { LastSession(in: store) }.value
        dropLastWhenLate()
    }

    private func dropLastWhenLate() {
        if let last, !last.canGoOn(at: Date().timeIntervalSince1970) { self.last = nil }
    }

    // MARK: - Transfer

    func sendAgain(_ id: String) async { await outbox.sendAgain(id) }

    func delete(_ id: String) async {
        do {
            try await outbox.delete(id)
            if finished?.id == id { finished = nil }
            await findLast()
        } catch {
            Log.fail(.transfer, "delete a session", error)
            notice = "Chưa xoá được buổi này. Hãy thử lại."
        }
    }

    private func play(_ haptic: WKHapticType) { WKInterfaceDevice.current().play(haptic) }
}

#if targetEnvironment(simulator)
extension WatchModel {
    /// States put together by hand, for pictures. `launch` has not run, so nothing changes them afterwards.
    func pose(_ device: DeviceStatus, racketHand: Hand, needsPermission: Bool) {
        self.device = device
        profile.racketHand = racketHand
        isPhoneReachable = true
        self.needsPermission = needsPermission
        phase = .ready
    }

    /// `blockBegan` in session time. `isPressed`: the block button was pressed a moment ago and the iPhone has not answered.
    func pose(_ recording: Recording, phone state: PhoneState, blockBegan: Double, isPressed: Bool) {
        self.recording = recording
        phase = .recording
        // First without the block, so that its swings count from then on.
        var before = state
        before.block?.isRunning = false
        before.sentAt -= 1
        _ = phone.hear(before, stored: true, at: blockBegan)
        _ = phone.hear(state, stored: true, at: blockBegan)
        if isPressed { _ = phone.pressBlock(during: recording.info.sessionID, at: blockBegan) }
        updateCamera()
    }

    /// `isLast`: it can still go on.
    func pose(_ finished: FinishedSession, isLast: Bool, info: SessionInfo) {
        self.finished = finished
        if isLast { last = LastSession(info: info, endedAt: Date().timeIntervalSince1970) }
        page = .over
    }

    func poseReminder() {
        let now = Date().timeIntervalSince1970
        recording?.paused.resume()
        recording?.paused.pause(at: now - 60)
        _ = recording?.paused.add([20, 15, 10, 5].map { now - $0 }, now: now)
    }
}
#endif
