import Foundation
import Observation
import TennisCore

/// What the home page shows beyond the cards of `AppModel`: the newest session as a whole, and what the sessions say together.
@MainActor
@Observable
final class SessionListModel {
    private(set) var latest: ReviewModel?
    private(set) var digests: [String: SessionDigest] = [:]
    private(set) var load: WeeklyLoad?
    /// How the newest session was, beside the earlier ones of its drill.
    private(set) var result: SessionResult?
    /// What all sessions say to do next.
    private(set) var advice: SeasonAdvice?
    /// Of every session, oldest first.
    private(set) var rows: [SessionRows] = []

    func load(_ app: AppModel) async {
        guard let newest = app.sessions?.first else { return latest = nil }
        let review = latest.flatMap { $0.sessionID == newest.id ? $0 : nil } ?? ReviewModel(app: app, sessionID: newest.id)
        await review.load()
        guard !Task.isCancelled else { return }
        latest = review
        let rows = await app.allRows()
        guard !Task.isCancelled else { return }
        self.rows = rows
        digests = Dictionary(rows.map { ($0.info.sessionID, SessionDigest($0)) }, uniquingKeysWith: { $1 })
        let weeks = WeeklyLoad(rows)
        load = weeks.isEmpty ? nil : weeks
        result = rows.first { $0.info.sessionID == newest.id }.map { SessionResult($0, among: rows, isCopy: newest.isCopy) }
        // The ways of the wrist are read from the samples of every session the first time, so the rest does not wait for them.
        let advice = await app.advice(rows)
        if !Task.isCancelled { self.advice = advice }
    }

    /// Sessions that share their day with another one; only those need the time next to the date.
    nonisolated static func sameDay(_ sessions: [(id: String, date: Date)], calendar: Calendar = .current) -> Set<String> {
        let days = Dictionary(grouping: sessions) { calendar.startOfDay(for: $0.date) }
        return Set(days.values.filter { $0.count > 1 }.flatMap { $0.map(\.id) })
    }
}
