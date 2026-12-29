import Foundation
import Observation
import TennisCore

/// The finished sessions on this Watch and how far each one is on its way to the iPhone.
@MainActor
@Observable
final class Outbox {
    private(set) var items: [TransferQueue.Item] = []
    /// Sessions wait and nothing has moved for a while.
    private(set) var isStuck = false
    @ObservationIgnored private let queue: TransferQueue
    @ObservationIgnored private var retry: Task<Void, Never>?
    @ObservationIgnored private var stall = TransferStall()
    /// The files wait on purpose.
    @ObservationIgnored private var isLive = false

    init(store: SessionStore, sender: FileSender) { queue = TransferQueue(store: store, sender: sender) }

    var waitingFiles: Int { items.filter { $0.state == .sending }.reduce(0) { $0 + $1.totalFiles - $1.sentFiles } }

    /// The session being recorded now is left alone.
    func setRecording(_ id: String?) async {
        isLive = false
        await queue.setRecording(id)
    }

    /// The recording that is watched live, `nil` when nobody watches. Say it again every few seconds: two calls close together may change places.
    func setLive(_ id: String?) {
        isLive = id != nil
        Task { await queue.setLive(id) }
    }

    /// A chunk of the session being recorded travels as soon as it is closed.
    func send(_ chunk: MotionChunkInfo, of session: SessionInfo) async {
        await queue.add(chunk, of: session)
        await queue.pump()
    }

    /// Looks at the disk again. Returns the sessions a crash had left open.
    @discardableResult
    func refresh() async -> [String] {
        var rescued: [String] = []
        do { rescued = try await queue.refresh() } catch { Log.fail(.transfer, "read the sessions on disk", error) }
        await show()
        return rescued
    }

    /// Also picks up a session whose files could not be closed the first time.
    func send() async {
        await refresh()
        await queue.pump()
        await show()
    }

    func sendAgain(_ id: String) async {
        await queue.sendAgain(id)
        stall.restart(now: Date().timeIntervalSince1970)
        await show()
    }

    func delete(_ id: String) async throws {
        try await queue.delete(id)
        await show()
    }

    func acknowledge(_ ack: SyncAck) async {
        await queue.acknowledge(ack)
        await show()
    }

    func finished(_ metadata: TransferMetadata, delivered: Bool) async {
        await queue.finished(metadata, delivered: delivered)
        await show()
        if !delivered { retryLater() }
    }

    /// Also called every few seconds, because a transfer that stands still sends no event.
    func checkForStall() {
        let now = Date().timeIntervalSince1970
        if isLive { stall.restart(now: now) }
        let isStuckNow = stall.check(items, now: now)
        if isStuckNow != isStuck { isStuck = isStuckNow }
    }

    private func show() async {
        items = await queue.items()
        checkForStall()
    }

    private func retryLater() {
        guard retry == nil else { return }
        retry = Task { [weak self] in
            try? await Task.sleep(for: .seconds(RecorderLimits.transferRetrySeconds))
            self?.retry = nil
            await self?.send()
        }
    }
}

#if targetEnvironment(simulator)
extension Outbox {
    /// A list put together by hand, for pictures.
    func pose(_ items: [TransferQueue.Item], isStuck: Bool) {
        self.items = items
        self.isStuck = isStuck
    }
}
#endif
