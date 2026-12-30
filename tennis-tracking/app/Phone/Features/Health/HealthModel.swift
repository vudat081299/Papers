import Foundation
import Observation
import TennisCore

/// The numbers of the page for one session, the last seven days and the last thirty.
@MainActor
@Observable
final class HealthModel {
    var span: HealthSpan
    private var reports: [HealthSpan: HealthReport] = [:]
    /// `nil`: the newest one.
    @ObservationIgnored private let session: String?

    init(session: String?) {
        self.session = session
        span = .session
    }

    var report: HealthReport { reports[span] ?? HealthReport(waiting: span.days.map { "\($0) ngày qua" } ?? "Buổi gần nhất") }

    func load(_ app: AppModel, now: Date = Date()) async {
        let (cards, hrMax) = (app.sessions ?? [], app.settings.heartMax)
        if let card = session == nil ? cards.first : cards.first(where: { $0.id == session }) {
            let health = await app.health.health(of: card.id, hrMax: hrMax)
            guard !Task.isCancelled else { return }
            reports[.session] = HealthReport([health].compactMap { $0 }, span: .session, day: Format.day(card.date), hrMax: hrMax)
        }
        for span in [HealthSpan.week, .month] {
            guard let start = span.start(before: now) else { continue }
            var found: [SessionHealth] = []
            for card in cards where card.date >= start {
                guard let health = await app.health.health(of: card.id, hrMax: hrMax) else { continue }
                found.append(health)
            }
            guard !Task.isCancelled else { return }
            reports[span] = HealthReport(found, span: span, day: "", hrMax: hrMax)
        }
    }
}
