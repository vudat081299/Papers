import Foundation
import Observation
import TennisCore

/// What the list shows beyond the cards of `AppModel`: the kinds of strokes in each session, and the newest session as a whole.
@MainActor
@Observable
final class SessionListModel {
    private(set) var tallies: [String: [StrokeKind: Int]] = [:]
    private(set) var latest: ReviewModel?

    func load(_ app: AppModel) async {
        guard let newest = app.sessions?.first else { return }
        let review = latest?.sessionID == newest.id ? latest! : ReviewModel(app: app, sessionID: newest.id)
        await review.load()
        latest = review
        let rows = await app.allRows()
        tallies = Dictionary(rows.map { ($0.info.sessionID, SessionSummary.counts($0.rows)) }, uniquingKeysWith: { $1 })
    }

    /// Sessions that share their day with another one; only those need the time next to the date.
    nonisolated static func sameDay(_ sessions: [(id: String, date: Date)], calendar: Calendar = .current) -> Set<String> {
        let days = Dictionary(grouping: sessions) { calendar.startOfDay(for: $0.date) }
        return Set(days.values.filter { $0.count > 1 }.flatMap { $0.map(\.id) })
    }
}
