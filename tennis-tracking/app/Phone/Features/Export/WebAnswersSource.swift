import Foundation
import TennisCore

/// The answers of the sessions that one account sends, as in the file for the computer.
struct WebAnswersSource: WebAnswerSource {
    let repository: SessionRepository
    let trials: [Trial]
    /// The highest heart rate in use.
    var hrMax: Int?

    var version: String { "\((try? TennisJSON.encode(trials.sorted { $0.id < $1.id })).map(CloudData.hash) ?? "") \(hrMax ?? 0)" }

    func answers(of sessions: [String]) async throws -> WebAnswers? {
        var bundles: [SessionBundle] = []
        for id in sessions {
            try Task.checkCancellation()
            if let bundle = try? await repository.bundle(id) { bundles.append(bundle) }
        }
        bundles.sort { ($0.info.startedAt, $0.info.sessionID) < ($1.info.startedAt, $1.info.sessionID) }
        let rows = bundles.filter { $0.strokes != nil }.map { SessionRows($0) }
        return rows.isEmpty ? nil : WebExporter.answers(rows, trials: trials, played: bundles.filter { !$0.blocks.isEmpty }.map { PlayedSession($0) }, hrMax: hrMax)
    }
}
