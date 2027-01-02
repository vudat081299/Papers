import Foundation
import TennisCore

/// Corrections that the player made on the web page.
extension CloudSyncRun {
    /// `edits`: those that no phone has taken. They go into the files of the recordings, and lie over the copies until the phone with the recording has them.
    func take(_ edits: [StrokeEdit], _ pass: inout Pass) async throws {
        for (id, own) in Dictionary(grouping: edits, by: \.sessionID) where repository.isReadyForWeb(id) && !skipping.contains(id) {
            do {
                guard try await repository.work(id).owner == userID else { continue }
                let taken = try await repository.take(own, session: id)
                if taken.hasChanged { pass.report.hasNews = true }
                pass.settled[id] = Set(taken.settled.map(\.editID))
            } catch { Log.fail(.cloud, "take the corrections of a session", error) }
        }
        await lay(edits, keeping: copies.ids, &pass)
    }

    /// `behind`: see `CopyStore.lay`.
    func lay(_ edits: [StrokeEdit], keeping behind: Set<String>, _ pass: inout Pass) async {
        do { if try await copies.lay(edits, keeping: behind) { pass.report.hasNews = true } } catch { Log.fail(.cloud, "keep the corrections of the copies", error) }
    }

    /// Only now that the rows on the web have them: until then the page lays them over the old numbers.
    func noteTaken(_ pass: inout Pass) async throws {
        let sent = pass.settled.filter { pass.landed.contains($0.key) }.flatMap(\.value)
        do { try await client.noteTaken(sent, as: userID) } catch let error as CloudError where error.isServerTrouble { pass.trouble = error }
    }
}
