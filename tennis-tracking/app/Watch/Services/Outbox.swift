import Foundation
import Observation
import TennisCore

/// The finished sessions on this Watch and how far each one is on its way to the iPhone.
@MainActor
@Observable
final class Outbox {
    private(set) var items: [TransferQueue.Item] = []
    @ObservationIgnored private let queue: TransferQueue
    @ObservationIgnored private var retry: Task<Void, Never>?

    init(store: SessionStore, sender: FileSender) { queue = TransferQueue(store: store, sender: sender) }

    var waitingFiles: Int { items.filter { $0.state == .sending }.reduce(0) { $0 + $1.totalFiles - $1.sentFiles } }

    /// The session being recorded now is left alone.
    func setRecording(_ id: String?) async { await queue.setRecording(id) }

    /// Looks at the disk again. Returns the sessions a crash had left open.
    @discardableResult
    func refresh() async -> [String] {
        var rescued: [String] = []
        do { rescued = try await queue.refresh() } catch { Log.fail(.transfer, "read the sessions on disk", error) }
        items = await queue.items()
        return rescued
    }

    /// Also picks up a session whose files could not be closed the first time.
    func send() async {
        await refresh()
        await queue.pump()
        items = await queue.items()
    }

    func sendAgain(_ id: String) async {
        await queue.sendAgain(id)
        items = await queue.items()
    }

    func delete(_ id: String) async throws {
        try await queue.delete(id)
        items = await queue.items()
    }

    func acknowledge(_ ack: SyncAck) async {
        await queue.acknowledge(ack)
        items = await queue.items()
    }

    func finished(_ metadata: TransferMetadata, delivered: Bool) async {
        await queue.finished(metadata, delivered: delivered)
        items = await queue.items()
        if !delivered { retryLater() }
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
