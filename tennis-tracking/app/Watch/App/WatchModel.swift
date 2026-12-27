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

    var page = Page.ready
    private(set) var profile = PlayerProfile.load()

    @ObservationIgnored private let store: SessionStore
    @ObservationIgnored private let sensor = MotionSensor()
    @ObservationIgnored private let workout = WorkoutKeeper()
    @ObservationIgnored private var link: PhoneLink!
    @ObservationIgnored private var transfers: TransferQueue!
    @ObservationIgnored private var pipeline: RecordingPipeline?
    @ObservationIgnored private var session: SessionInfo?
    /// A write that failed before the recording was announced as started.
    @ObservationIgnored private var earlyFailure: RecorderProblem?
    @ObservationIgnored private var hasWarnedBattery = false
    @ObservationIgnored private var hasWarnedStall = false
    @ObservationIgnored private var hasLaunched = false
    @ObservationIgnored private var hasLoaded = false
    @ObservationIgnored private var isRecovering = false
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
        let rescued = (try? await transfers.refresh()) ?? []
        if !rescued.isEmpty {
            notice = "Buổi ghi trước bị ngắt giữa chừng. App đã giữ lại phần đã ghi; bấm Start để ghi tiếp thành phiên mới."
        }
        hasLoaded = true
        if !isRecovering { phase = .ready }
        await refreshItems()
        // Only now can a Start from the iPhone be answered.
        link.activate()
        startTicker()
    }

    func recoverWorkout() async {
        guard phase == .launching || phase == .ready else { return }
        // No Start meanwhile: only one workout session can run.
        isRecovering = true
        phase = .launching
        await workout.closeOrphan()
        isRecovering = false
        if hasLoaded { phase = .ready }
    }

    func becameActive() {
        guard hasLaunched, phase != .launching else { return }
        device = .current()
        Task { await pumpTransfers() }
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
        try? await workout.requestPermission()
    }

    func updateProfile(_ new: PlayerProfile) {
        guard new != profile else { return }
        profile = new
        new.save()
    }

    func dismissProblem() { problem = nil }
    func dismissNotice() { notice = nil }

    // MARK: - Start

    func start() async { _ = await start(from: nil) }

    private func start(from remote: SessionInfo?) async -> LinkReply {
        if let remote, let session, remote.sessionID == session.sessionID, phase == .recording {
            return LinkReply(ok: true)
        }
        guard phase == .ready else { return LinkReply(ok: false, reason: "Watch đang bận với một phiên khác.") }
        phase = .starting
        problem = nil
        notice = nil
        var info = remote ?? SessionInfo(playerID: profile.playerID, racketHand: profile.racketHand,
                                         watchWrist: DeviceStatus.wrist)
        info.watchModel = DeviceStatus.modelIdentifier
        do {
            try await checkBeforeStart(isRemote: remote != nil)
            guard !FileManager.default.fileExists(atPath: store.directory(info.sessionID).path) else {
                throw RecorderProblem.alreadyRecorded
            }
        } catch {
            return refuse(error)
        }
        // Set before the folder exists, so that a transfer event does not take it for an abandoned session.
        session = info
        await transfers.setRecording(info.sessionID)
        do {
            try await beginRecording(info)
        } catch {
            await sensor.stop()
            _ = try? await pipeline?.finish()
            pipeline = nil
            workout.cancel()
            try? store.delete(session: info.sessionID)
            await transfers.setRecording(nil)
            session = nil
            return refuse(error)
        }
        if remote != nil { updateProfile(PlayerProfile(playerID: info.playerID, racketHand: info.racketHand)) }
        startedAt = Date()
        phase = .recording
        play(.start)
        sendStatus()
        return LinkReply(ok: true)
    }

    private func refuse(_ error: Error) -> LinkReply {
        let reason = error as? RecorderProblem ?? .workoutFailed
        problem = reason
        phase = .ready
        play(.failure)
        return LinkReply(ok: false, reason: reason.message)
    }

    private func checkBeforeStart(isRemote: Bool) async throws {
        guard sensor.isAvailable else { throw RecorderProblem.noMotionSensor }
        guard workout.isAvailable else { throw RecorderProblem.healthUnavailable }
        device = .current()
        if let free = device.freeBytes, free < RecorderLimits.minFreeBytesToStart { throw RecorderProblem.storageLow }
        if let battery = device.battery, battery < RecorderLimits.minBatteryToStart, !device.isCharging {
            throw RecorderProblem.batteryLow
        }
        if workout.permission == .notDetermined {
            if isRemote { throw RecorderProblem.healthNotAsked }
            do { try await workout.requestPermission() } catch { throw RecorderProblem.healthDenied }
        }
        guard workout.permission == .sharingAuthorized else { throw RecorderProblem.healthDenied }
    }

    private func beginRecording(_ info: SessionInfo) async throws {
        progress = RecordingProgress()
        markCount = 0
        earlyFailure = nil
        hasWarnedBattery = false
        hasWarnedStall = false
        let pipeline: RecordingPipeline
        do {
            pipeline = try await Self.makePipeline(info, store: store, onProgress: { [weak self] progress in
                Task { @MainActor in self?.received(progress) }
            }, onFailure: { [weak self] error in
                let problem = RecorderProblem.writing(error)
                Task { @MainActor in await self?.writingFailed(problem) }
            })
        } catch {
            throw RecorderProblem.writing(error)
        }
        self.pipeline = pipeline
        do { try await workout.start() } catch { throw RecorderProblem.workoutFailed }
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

    /// Not on the main actor, because it creates files.
    private nonisolated static func makePipeline(_ info: SessionInfo, store: SessionStore,
                                                 onProgress: @escaping @Sendable (RecordingProgress) -> Void,
                                                 onFailure: @escaping @Sendable (Error) -> Void) async throws -> RecordingPipeline {
        try store.write(info, SessionStore.File.session, session: info.sessionID)
        let writer = try MotionChunkWriter(directory: store.directory(info.sessionID), sessionID: info.sessionID,
                                           sampleRate: TennisConfig.sampleRate)
        return RecordingPipeline(writer: writer, onProgress: onProgress, onFailure: onFailure)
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
        if isStalled, !hasWarnedStall, phase == .recording { play(.failure) }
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
        link.send(WatchStatus(sessionID: session?.sessionID ?? "", state: state, sampleCount: progress.sampleCount,
                              rateHz: phase == .recording ? progress.rateHz : 0, battery: device.battery ?? -1, queued: waiting))
    }

    // MARK: - Stop

    func stop() async { await stop(because: nil) }

    private func stop(because reason: RecorderProblem?) async {
        guard phase == .recording, let pipeline else { return }
        phase = .saving
        problem = reason
        await sensor.stop()
        do { _ = try await pipeline.finish() } catch { problem = .saveFailed }
        self.pipeline = nil
        play(problem == nil ? .stop : .failure)
        // Last, because the app may be suspended as soon as the workout is over.
        await transfers.setRecording(nil)
        _ = try? await transfers.refresh()
        await transfers.pump()
        await workout.stop()
        session = nil
        startedAt = nil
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
        do { try await transfers.delete(id) } catch { notice = "Chưa xoá được phiên này. Hãy thử lại." }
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
        case .start(let info, let answer):
            answer(await start(from: info))
        case .stop(let answer):
            guard phase == .recording else {
                answer(LinkReply(ok: false, reason: "Watch không đang ghi."))
                return
            }
            answer(LinkReply(ok: true))
            await stop()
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
