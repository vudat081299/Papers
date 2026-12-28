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

    /// `nil` once the analysis is done.
    var story: AnalysisStory? {
        state.flatMap { AnalysisStory($0, session: AnalysisStory.Session(bundle, hasPartners: !partners.isEmpty), timeLeft: app.analysis.timeLeft(sessionID)) }
    }

    /// Forehands whose clip can be watched and that have no result yet.
    var forehandsToRecord: Int { bundle?.hasClips == true ? OutcomeQueue.forehands(rows).count : 0 }

    /// This session among the earlier ones of its drill; empty without a drill.
    func comparisons() async -> [SessionComparison] { SessionComparison.make(current: sessionID, sessions: await app.allRows()) }
}
