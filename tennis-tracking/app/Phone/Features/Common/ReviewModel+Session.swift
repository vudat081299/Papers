import Foundation
import TennisCore

/// The session as a whole, for the tops of the pages that show it.
extension ReviewModel {
    var card: SessionCard? { app.sessions?.first { $0.id == sessionID } }
    /// Recordings of the Watch that could belong to this film.
    var partners: [SessionCard] { card.map(app.watchPartners) ?? [] }

    /// `nil` until the session is read and its strokes are found.
    var minutes: SessionMinutes? {
        guard let bundle, bundle.strokes != nil else { return nil }
        return SessionMinutes(bundle, items: items)
    }

    /// `nil` once the analysis is done, and for a copy, which has none.
    var story: AnalysisStory? {
        isReadOnly ? nil : state.flatMap { AnalysisStory($0, session: AnalysisStory.Session(bundle, hasPartners: !partners.isEmpty), timeLeft: app.analysis.timeLeft(sessionID)) }
    }

    /// Strokes the advice counts, whose clip can be watched and that have no result yet.
    var groundToRecord: Int { items.filter { $0.isGround && $0.isToRecord }.count }

    /// This session among the earlier ones of its drill; empty without a drill.
    func comparisons() async -> [SessionComparison] { SessionComparison.make(current: sessionID, sessions: await app.allRows()) }
}
