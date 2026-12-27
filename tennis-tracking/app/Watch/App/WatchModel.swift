import Foundation
import Observation
import TennisCore
import WatchKit

@MainActor
@Observable
final class WatchModel {
    enum Phase: Equatable { case launching, ready, starting, recording, saving }
    enum Page: Hashable { case ready, sync }

    private(set) var phase = Phase.launching
    private(set) var problem: RecorderProblem?
    private(set) var notice: String?
    private(set) var device = DeviceStatus()
    private(set) var isPhoneReachable = false
    private(set) var items: [TransferQueue.Item] = []

    // The recording on screen.
    private(set) var startedAt: Date?
    private(set) var progress = RecordingProgress()
    private(set) var markCount = 0
    private(set) var cameraWarning: PhoneState.Warning?
    private(set) var phone: PhoneState?
    /// A block button pressed here that the iPhone has not shown yet.
    private(set) var press: BlockPress?
    private(set) var session: SessionInfo?

    var page = Page.ready
    private(set) var profile = PlayerProfile.load()

    @ObservationIgnored private let store: SessionStore
    @ObservationIgnored private let sensor = MotionSensor()
    @ObservationIgnored private let workout = WorkoutKeeper()
    @ObservationIgnored private var link: PhoneLink!
    @ObservationIgnored private var transfers: TransferQueue!
    @ObservationIgnored private var pipeline: RecordingPipeline?
    @ObservationIgnored private var phoneHeardAt = Date.distantPast
    /// The iPhone's Stop came while the recording was still starting.
    @ObservationIgnored private var stopAsked = false
    /// A write that failed before the recording was announced as started.
    @ObservationIgnored private var earlyFailure: RecorderProblem?
    @ObservationIgnored private var hasWarnedBattery = false
    @ObservationIgnored private var hasWarnedStall = false
    @ObservationIgnored private var hasLaunched = false
    @ObservationIgnored private var ticker: Task<Void, Never>?
    @ObservationIgnored private var retry: Task<Void, Never>?

    init() {
        let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        store = SessionStore(root: documents.appendingPathComponent("Sessions", isDirectory: true))
        link = PhoneLink { [weak self] event in
            Task { @MainActor in await self?.handle(event) }
        }
        transfers = TransferQueue(store: store, sender: link)
        workout.onInterruption = { [weak self] in
            Task { await self?.stop(because: .workoutInterrupted) }
        }
    }

    // MARK: - Launch

    func launch() async {
        guard !hasLaunched else { return }
        hasLaunched = true
        device = .current()
        await resumeInterrupted()
        if phase != .recording { await workout.closeOrphan() }
        do {
            if try await !transfers.refresh().isEmpty {
                notice = "Buổi ghi trước bị ngắt giữa chừng. App đã giữ lại phần đã ghi."
            }
        } catch {
            Log.fail(.transfer, "read the sessions on disk", error)
        }
        if phase == .launching { phase = .ready }
        await refreshItems()
        // Only now can a Start from the iPhone be answered.
        link.activate()
        startTicker()
    }

    /// After a crash or a kill during play: go on with the same session without being asked.
    private func resumeInterrupted() async {
        guard phase == .launching || phase == .ready, let info = await Self.interrupted(store),
              phase == .launching || phase == .ready else { return }
        guard await record(info, resuming: true, canAsk: false).ok else { return }
        notice = "App vừa bị ngắt và đang ghi tiếp buổi này. Đoạn bị ngắt không có số đo."
    }

    private nonisolated static func interrupted(_ store: SessionStore) async -> SessionInfo? {
        for info in (try? store.list()) ?? [] {
            guard var state = (try? store.read(RecordingState.self, RecordingState.fileName, session: info.sessionID)) ?? nil,
                  state.isOpen else { continue }
            let last = MotionChunkWriter.lastTime(directory: store.directory(info.sessionID))
            if state.shouldResume(lastT: last, unix: Date().timeIntervalSince1970) { return info }
            state.isOpen = false
            try? store.write(state, RecordingState.fileName, session: info.sessionID)
        }
        return nil
    }

    /// The iPhone opened this app through HealthKit. The session comes over WatchConnectivity, as a message or as the stored state.
    func phoneAsked() async {
        await launch()
        let deadline = Date().addingTimeInterval(RecorderLimits.phoneRequestTimeout)
        while phase == .ready || phase == .launching, Date() < deadline {
            if phase == .ready, let phone, phone.wantsRecording,
               Date().timeIntervalSince1970 - phone.sentAt < RecorderLimits.phoneRequestMaxAge, !exists(phone.session.sessionID) {
                _ = await start(from: phone.session, byPlayer: false)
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
            await pumpTransfers()
        }
    }

    /// The Watch wakes the app in the background to deliver an ack or a finished transfer.
    func receivePendingContent() async {
        await launch()
        for _ in 0..<50 where link.hasContentPending {
            try? await Task.sleep(for: .milliseconds(200))
        }
        await refreshItems()
    }

    /// Asked when the first screen appears, not at Start: a request from the iPhone cannot wait for an answer.
    func askPermission() async {
        guard workout.isAvailable, workout.permission == .notDetermined else { return }
        do { try await workout.requestPermission() } catch { Log.fail(.workout, "ask for Health", error) }
    }

    func updateProfile(_ new: PlayerProfile) {
        guard new != profile else { return }
        profile = new
        new.save()
    }

    func dismissProblem() { problem = nil }
    func dismissNotice() { notice = nil }

    /// Strokes are read from the racket wrist, so this must be said before play.
    var isOnWrongWrist: Bool { DeviceStatus.wrist != (session?.racketHand ?? profile.racketHand) }

    // MARK: - Start

    func start() async {
        // While the iPhone films, the button joins its session instead of making a second one.
        if let phone, phone.wantsRecording, Date().timeIntervalSince(phoneHeardAt) < PhoneState.silentAfterSeconds {
            _ = await start(from: phone.session, byPlayer: true)
            return
        }
        guard phase == .ready else { return }
        _ = await record(SessionInfo(playerID: profile.playerID, racketHand: profile.racketHand, watchWrist: DeviceStatus.wrist),
                         resuming: false, canAsk: true)
    }

    private func start(from remote: SessionInfo, byPlayer: Bool) async -> LinkReply {
        if remote.sessionID == session?.sessionID {
            if phase == .recording { return LinkReply(ok: true) }
            if phase == .starting { return LinkReply(ok: false, reason: "Watch đang bắt đầu…") }
        }
        guard phase == .ready else { return LinkReply(ok: false, reason: "Watch đang bận với một phiên khác.") }
        if let state = (try? store.read(RecordingState.self, RecordingState.fileName, session: remote.sessionID)) ?? nil,
           !state.mayGoOn(byPlayer: byPlayer) {
            return LinkReply(ok: false, reason: "Bạn đã bấm Stop trên Watch. Muốn ghi tiếp buổi này thì bấm Thử lại.")
        }
        let reply = await record(remote, resuming: exists(remote.sessionID), canAsk: false)
        if reply.ok { updateProfile(PlayerProfile(playerID: remote.playerID, racketHand: remote.racketHand)) }
        return reply
    }

    private func record(_ given: SessionInfo, resuming: Bool, canAsk: Bool) async -> LinkReply {
        phase = .starting
        stopAsked = false
        let before = problem
        problem = nil
        notice = nil
        var info = given
        info.watchModel = DeviceStatus.modelIdentifier
        // Only the Watch knows this; the iPhone sends what the player once chose there.
        info.watchWrist = DeviceStatus.wrist
        do {
            try await checkBeforeStart(canAsk: canAsk)
        } catch {
            return refuse(error, before: before)
        }
        // Set before the folder exists, so that a transfer event does not take it for an abandoned session.
        session = info
        await transfers.setRecording(info.sessionID)
        do {
            try await beginRecording(info, resuming: resuming)
        } catch {
            await sensor.stop()
            _ = try? await pipeline?.finish()
            pipeline = nil
            workout.cancel()
            if !resuming { try? store.delete(session: info.sessionID) }
            await transfers.setRecording(nil)
            session = nil
            if resuming { _ = try? await transfers.refresh() }
            return refuse(error, before: before)
        }
        startedAt = resuming ? info.startedDate ?? Date() : Date()
        press = nil
        phase = .recording
        Log.note(.session, (resuming ? "recording again" : "recording") + ", wrist \(info.watchWrist.rawValue), racket \(info.racketHand.rawValue)")
        play(isOnWrongWrist ? .failure : .start)
        updateCamera()
        if stopAsked || (phone?.session.sessionID == info.sessionID && phone?.wantsRecording == false) {
            await stopForPhone()
            return LinkReply(ok: false, reason: "Đã dừng vì bạn bấm Stop trên iPhone.")
        }
        sendStatus()
        return LinkReply(ok: true)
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

    private func checkBeforeStart(canAsk: Bool) async throws {
        guard sensor.isAvailable else { throw RecorderProblem.noMotionSensor }
        guard workout.isAvailable else { throw RecorderProblem.healthUnavailable }
        device = .current()
        if let free = device.freeBytes, free < RecorderLimits.minFreeBytesToStart { throw RecorderProblem.storageLow }
        if let battery = device.battery, battery < RecorderLimits.minBatteryToStart, !device.isCharging {
            throw RecorderProblem.batteryLow
        }
        if workout.permission == .notDetermined {
            guard canAsk else { throw RecorderProblem.healthNotAsked }
            do {
                try await workout.requestPermission()
            } catch {
                Log.fail(.workout, "ask for Health", error)
                throw RecorderProblem.healthDenied
            }
        }
        guard workout.permission == .sharingAuthorized else { throw RecorderProblem.healthDenied }
    }

    private func beginRecording(_ info: SessionInfo, resuming: Bool) async throws {
        progress = RecordingProgress()
        markCount = 0
        earlyFailure = nil
        hasWarnedBattery = false
        hasWarnedStall = false
        let pipeline: RecordingPipeline
        do {
            pipeline = try await Self.makePipeline(info, resuming: resuming, store: store, onProgress: { [weak self] progress in
                Task { @MainActor in self?.received(progress) }
            }, onFailure: { [weak self] error in
                Log.fail(.writer, "write samples", error)
                let problem = RecorderProblem.writing(error)
                Task { @MainActor in await self?.writingFailed(problem) }
            })
        } catch let problem as RecorderProblem {
            throw problem
        } catch {
            Log.fail(.writer, "open the recording", error)
            throw RecorderProblem.writing(error)
        }
        self.pipeline = pipeline
        do {
            try await workout.start(resuming: resuming)
        } catch {
            Log.fail(.workout, "start", error)
            throw RecorderProblem.workoutFailed
        }
        pipeline.start()
        sensor.start(into: pipeline.buffer)

        let deadline = Date().addingTimeInterval(RecorderLimits.firstSampleTimeout)
        while pipeline.buffer.receivedCount == 0, sensor.lastError == nil, Date() < deadline {
            try? await Task.sleep(for: .milliseconds(50))
        }
        if sensor.lastError != nil { throw RecorderProblem.motionRefused }
        if pipeline.buffer.receivedCount == 0 { throw RecorderProblem.noSamples }
        if workout.hasFailed { throw RecorderProblem.workoutFailed }
        if let earlyFailure { throw earlyFailure }
    }

    /// Not on the main actor, because it reads and creates files.
    private nonisolated static func makePipeline(_ info: SessionInfo, resuming: Bool, store: SessionStore,
                                                 onProgress: @escaping @Sendable (RecordingProgress) -> Void,
                                                 onFailure: @escaping @Sendable (Error) -> Void) async throws -> RecordingPipeline {
        let (id, folder) = (info.sessionID, store.directory(info.sessionID))
        let (unix, uptime) = (Date().timeIntervalSince1970, ProcessInfo.processInfo.systemUptime)
        var clock = ClockAnchor(unix: unix, uptime: uptime)
        var shift = 0.0
        if resuming {
            guard let state = try store.read(RecordingState.self, RecordingState.fileName, session: id) else { throw RecorderProblem.alreadyRecorded }
            clock = state.clock
            shift = clock.shift(unix: unix, uptime: uptime)
            // New samples would lie before the old ones, and the writer would drop every one of them.
            if let last = MotionChunkWriter.lastTime(directory: folder), uptime + shift <= last { throw RecorderProblem.alreadyRecorded }
        }
        try store.write(info, SessionStore.File.session, session: id)
        Log.file.follow(folder)
        let writer = resuming
            ? try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: TennisConfig.sampleRate)
            : try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: TennisConfig.sampleRate)
        try store.write(RecordingState(isOpen: true, clock: clock), RecordingState.fileName, session: id)
        if resuming { Log.note(.writer, "goes on after \(writer.sampleCount) samples, clock shift \(shift)") }
        return RecordingPipeline(writer: writer, timeShift: shift, onProgress: onProgress, onFailure: onFailure)
    }

    // MARK: - While recording

    func mark() {
        guard phase == .recording, let pipeline else { return }
        pipeline.mark(at: sensor.now)
        markCount += 1
        play(.click)
    }

    private func received(_ progress: RecordingProgress) {
        guard phase == .starting || phase == .recording else { return }
        self.progress = progress
        let isStalled = progress.secondsWithoutSamples > RecorderLimits.stallSeconds
        if isStalled, !hasWarnedStall, phase == .recording {
            Log.fail(.sensor, "no samples for \(Int(progress.secondsWithoutSamples)) s", sensor.lastError)
            play(.failure)
        }
        hasWarnedStall = isStalled
    }

    private func writingFailed(_ problem: RecorderProblem) async {
        if phase == .starting { earlyFailure = problem }
        await stop(because: problem)
    }

    var isStalled: Bool { progress.secondsWithoutSamples > RecorderLimits.stallSeconds }

    private func startTicker() {
        ticker = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(TennisConfig.statusIntervalSeconds))
                guard let self else { return }
                await self.tick()
            }
        }
    }

    private func tick() async {
        device = .current()
        isPhoneReachable = link.isReachable
        sendStatus()
        guard phase == .recording else { return }
        if let press { link.send(.block(press)) }
        updateCamera()
        if let battery = device.battery, battery <= RecorderLimits.lowBattery, !device.isCharging, !hasWarnedBattery {
            hasWarnedBattery = true
            play(.notification)
        }
        if let free = device.freeBytes, free < RecorderLimits.minFreeBytesToContinue { await stop(because: .storageFull) }
    }

    private func sendStatus() {
        let state: WatchState
        switch phase {
        case .launching, .ready: state = problem == nil ? .ready : .failed
        case .starting: state = .starting
        case .recording: state = .recording
        case .saving: state = .saving
        }
        let waiting = items.filter { $0.state == .sending }.reduce(0) { $0 + $1.totalFiles - $1.sentFiles }
        link.send(.status(WatchStatus(sessionID: session?.sessionID ?? "", state: state, sampleCount: progress.sampleCount,
                                      rateHz: phase == .recording ? progress.rateHz : 0, battery: device.battery ?? -1, queued: waiting,
                                      wrist: DeviceStatus.wrist, problem: problem?.message ?? "")))
    }

    // MARK: - The iPhone's side

    private func received(_ state: PhoneState, stored: Bool) async {
        guard state.sentAt >= phone?.sentAt ?? 0 else { return }
        phone = state
        phoneHeardAt = stored ? min(Date(), Date(timeIntervalSince1970: state.sentAt)) : Date()
        guard let session, state.session.sessionID == session.sessionID else { return }
        if let press, press.isSettled(by: state.block) { self.press = nil }
        updateCamera()
        if !state.wantsRecording, phase == .recording { await stopForPhone() }
    }

    private func stopForPhone() async {
        await stop(because: nil)
        if problem == nil { notice = "Đã dừng vì bạn bấm Stop trên iPhone." }
    }

    private func updateCamera() {
        let new = session.flatMap { phone?.warning(sessionID: $0.sessionID, silence: Date().timeIntervalSince(phoneHeardAt)) }
        guard new != cameraWarning else { return }
        let old = cameraWarning
        cameraWarning = new
        guard phase == .recording else { return }
        Log.note(.session, "iPhone camera: \(new.map { "\($0)" } ?? "films")")
        switch new {
        case .paused, .stopped: play(.failure)
        case .silent: play(.notification)
        case nil: if old != .silent { play(.success) }
        }
    }

    /// The block to show, with a press the iPhone has not confirmed already applied.
    var block: BlockCue? {
        guard let phone, let session, phone.session.sessionID == session.sessionID, phone.wantsRecording, var cue = phone.block else { return nil }
        if let press, press.blockID == cue.id { cue.isRunning = press.end == nil }
        return cue
    }

    func pressBlock() {
        guard phase == .recording, let session, let block, press?.end == nil else { return }
        let now = Date().timeIntervalSince1970
        // The iPhone keeps its own start when it already has one.
        let new = BlockPress(sessionID: session.sessionID, blockID: block.id, begin: press?.begin ?? now, end: block.isRunning ? now : nil)
        press = new
        link.send(.block(new))
        play(block.isRunning ? .stop : .start)
    }

    // MARK: - Stop

    func stop() async { await stop(because: nil, byPlayer: true) }

    private func stop(because reason: RecorderProblem?, byPlayer: Bool = false) async {
        guard phase == .recording, let pipeline, let id = session?.sessionID else { return }
        phase = .saving
        problem = reason
        Log.note(.session, "stop: \(reason.map { "\($0)" } ?? "Stop pressed")")
        // First, so that an app killed while it closes the files does not go on recording afterwards.
        do {
            if var state = try store.read(RecordingState.self, RecordingState.fileName, session: id) {
                state.isOpen = false
                if byPlayer { state.stoppedByPlayer = true }
                try store.write(state, RecordingState.fileName, session: id)
            }
        } catch {
            Log.fail(.writer, "note that the session is over", error)
        }
        await sensor.stop()
        do {
            _ = try await pipeline.finish()
        } catch {
            Log.fail(.writer, "close the recording", error)
            problem = .saveFailed
        }
        self.pipeline = nil
        play(problem == nil ? .stop : .failure)
        // Last, because the app may be suspended as soon as the workout is over.
        await transfers.setRecording(nil)
        _ = try? await transfers.refresh()
        await transfers.pump()
        await workout.stop()
        session = nil
        startedAt = nil
        cameraWarning = nil
        press = nil
        phase = .ready
        page = .sync
        await refreshItems()
        sendStatus()
    }

    // MARK: - Transfer

    func sendAgain(_ id: String) async {
        await transfers.sendAgain(id)
        await refreshItems()
    }

    func delete(_ id: String) async {
        do {
            try await transfers.delete(id)
        } catch {
            Log.fail(.transfer, "delete a session", error)
            notice = "Chưa xoá được phiên này. Hãy thử lại."
        }
        await refreshItems()
    }

    private func refreshItems() async { items = await transfers.items() }

    private func pumpTransfers() async {
        // Also picks up a session whose files could not be closed the first time.
        _ = try? await transfers.refresh(active: phase == .ready ? nil : session?.sessionID)
        await transfers.pump()
        await refreshItems()
    }

    private func handle(_ event: PhoneLink.Event) async {
        switch event {
        case .activated, .reachabilityChanged:
            isPhoneReachable = link.isReachable
            await pumpTransfers()
        case .start(let info, let byPlayer, let answer):
            // Sent after whatever is known here, so an older Stop for this session no longer counts.
            if phone?.session.sessionID == info.sessionID, phone?.wantsRecording == false { phone = nil }
            answer(await start(from: info, byPlayer: byPlayer))
        case .stop(let id, let answer):
            if phase == .starting, session?.sessionID == id {
                stopAsked = true
                answer(LinkReply(ok: true))
                return
            }
            guard phase == .recording, session?.sessionID == id else {
                answer(LinkReply(ok: false, reason: "Watch không đang ghi buổi này."))
                return
            }
            answer(LinkReply(ok: true))
            await stopForPhone()
        case .phone(let state, let stored):
            await received(state, stored: stored)
        case .resend(let id):
            Log.note(.transfer, "the iPhone asks for the files again")
            await sendAgain(id)
        case .acknowledged(let ack):
            await transfers.acknowledge(ack)
            await refreshItems()
        case .fileFinished(let metadata, let delivered):
            await transfers.finished(metadata, delivered: delivered)
            await refreshItems()
            if !delivered { retryLater() }
        }
    }

    private func retryLater() {
        guard retry == nil else { return }
        retry = Task { [weak self] in
            try? await Task.sleep(for: .seconds(RecorderLimits.transferRetrySeconds))
            guard let self else { return }
            self.retry = nil
            await self.pumpTransfers()
        }
    }

    private func play(_ haptic: WKHapticType) { WKInterfaceDevice.current().play(haptic) }
}
