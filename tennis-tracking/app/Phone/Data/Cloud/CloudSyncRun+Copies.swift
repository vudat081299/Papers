import Foundation
import TennisCore

/// Sessions of the account that this phone has no recording of.
extension CloudSyncRun {
    /// So that a session just played never waits for a hundred old ones.
    static let copiesPerPass = 10

    /// `listed`: what the server had when the pass began. `edits`: as in `take`.
    func fetch(_ listed: [CloudListing], _ edits: [StrokeEdit], _ pass: inout Pass, _ show: Show) async throws {
        let hidden = try await ledger.read().hidden
        let missing = listed.filter { pass.there[$0.id] != nil && hidden[$0.id] != userID && !repository.exists($0.id) }
        // After the look at the folders, see `CloudSurvey`.
        let deleted = try await repository.deletedSessions()
        let wanted = missing.filter { !deleted.contains($0.id) }
            .sorted { ($0.startedAt, $0.id) > ($1.startedAt, $1.id) }
        // That of a recording stays until the recording has taken over what it says, see `meetStrangers`.
        let extra = await copies.ids.subtracting(wanted.map(\.id)).filter { !repository.exists($0) }
        if !extra.isEmpty {
            await copies.remove(Array(extra))
            pass.report.hasNews = true
        }

        var behind: [CloudListing] = []
        for item in wanted where await copies.needs(item.id, hash: item.hash) { behind.append(item) }
        let batch = behind.prefix(Self.copiesPerPass)
        var fetched: Set<String> = []
        for (index, item) in batch.enumerated() {
            try Task.checkCancellation()
            guard freeBytes() ?? .max >= TransferInbox.minFreeBytes else {
                pass.report.unfetched = behind.count - fetched.count
                break
            }
            show(CloudProgress(done: index, total: batch.count, isFetching: true))
            do {
                // Deleted since the pass began: the next one will see.
                guard let row = try await client.session(item.id, as: userID) else { continue }
                try await copies.save(row, as: item.id)
                fetched.insert(item.id)
                pass.report.hasNews = true
            } catch let error as CloudError where error.isServerTrouble {
                pass.trouble = error
            } catch where !(error is CloudError || error is CancellationError) {
                // Not written. The others may still be.
                Log.fail(.cloud, "keep a copy", error)
            }
        }
        await lay(edits, keeping: Set(behind.map(\.id)).subtracting(fetched), &pass)
        // When nothing at all could be fetched, another try at once would end the same way.
        pass.report.hasMore = behind.count > batch.count && !fetched.isEmpty && pass.report.unfetched == 0
    }
}
