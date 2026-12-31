import Foundation
import TennisCore

/// One session as the answers over several sessions need it.
struct SessionRows: Sendable {
    var info: SessionInfo
    var rows: [ShotRow]
    /// Where the player stood for each stroke that was seen, folded to one end of the court.
    var places: [Point2]
    /// The two clocks were matched, but nothing confirmed it.
    var isUnverified: Bool
    /// Strokes the player marked on the Watch.
    var marked: Set<String>
    /// Strokes that can be watched, see `SessionBundle.filmed`.
    var filmed: Set<String>

    init(info: SessionInfo, rows: [ShotRow], places: [Point2] = [], isUnverified: Bool = false, marked: Set<String> = [], filmed: Set<String>? = nil) {
        self.info = info; self.rows = rows; self.places = places; self.isUnverified = isUnverified; self.marked = marked
        self.filmed = filmed ?? Set(rows.map(\.eventID))
    }

    init(_ bundle: SessionBundle) {
        let rows = bundle.rows
        self.init(info: bundle.info, rows: rows, places: Self.places(bundle, rows), isUnverified: bundle.sync?.status == .unverified, marked: Marks.strokes(bundle, rows: rows),
                  filmed: bundle.filmed)
    }

    /// `ShotRow` keeps only the depth.
    private static func places(_ bundle: SessionBundle, _ rows: [ShotRow]) -> [Point2] {
        let real = Set(rows.map(\.eventID))
        let (times, track) = TrackSmoother.track(bundle.positions)
        return bundle.events.filter { real.contains($0.eventID) }.compactMap { event in
            event.tVideo.flatMap { TrackSmoother.position(at: $0, t: times, points: track) }.map(Court.fold)
        }
    }

    /// Sessions with strokes, oldest first.
    static func all(in repository: SessionRepository) async -> [SessionRows] {
        var result: [SessionRows] = []
        for info in (try? await repository.sessions()) ?? [] {
            guard let bundle = try? await repository.bundle(info.sessionID), bundle.strokes != nil else { continue }
            result.append(SessionRows(bundle))
        }
        return result.sorted { ($0.info.startedAt, $0.info.sessionID) < ($1.info.startedAt, $1.info.sessionID) }
    }

    /// The rows of the strokes that can be watched.
    var filmedRows: [ShotRow] { rows.filter { filmed.contains($0.eventID) } }

    /// Without spaces around it; `nil` when the player named none.
    var drill: String? { info.drill.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.flatMap { $0.isEmpty ? nil : $0 } }

    /// Whether the miss analysis can use this session at all: it holds forehands of both groups.
    var countsForMisses: Bool { MissAnalysis.run(rows).sessions > 0 }

    /// The middle of the times at which the usable results were entered: `MissAnalysis` takes the sessions in this order.
    private var enteredAt: Double {
        let times = rows.filter { $0.outcome != nil && OutcomeQueue.countsForMisses($0) }.map { $0.recordedAt ?? 0 }.sorted()
        return times.isEmpty ? 0 : times[(times.count - 1) / 2]
    }

    /// An answer rests on the first sessions up to its last milestone. `sessions` holds the ones it could use.
    static func unverified(_ sessions: [SessionRows], used: Int) -> Int {
        sessions.filter(\.countsForMisses).enumerated().map { (time: $1.enteredAt, position: $0, isUnverified: $1.isUnverified) }
            .sorted { ($0.time, $0.position) < ($1.time, $1.position) }
            .prefix(used).filter(\.isUnverified).count
    }

    /// BQ4, and how many of the sessions behind it have an unchecked clock.
    static func miss(_ sessions: [SessionRows]) -> (report: MissReport, unverified: Int) {
        let report = MissAnalysis.run(sessions.flatMap(\.rows))
        return (report, unverified(sessions, used: report.sessions))
    }

    /// BQ5, likewise.
    static func fatigue(_ sessions: [SessionRows]) -> (report: FatigueReport, unverified: Int) {
        let report = MissAnalysis.fatigue(sessions: sessions.map { (info: $0.info, rows: $0.rows) })
        let same = report.drill == nil ? [] : sessions.filter { $0.drill == report.drill }
        return (report, unverified(same, used: report.sessions))
    }

    /// Empty when no session is half recorded.
    static func unfinishedNote(_ count: Int) -> String {
        count == 0 ? "" : " \(count) cú nằm trong buổi chưa chấm đủ: app chỉ tính buổi đã chấm từ \(Format.percent(TennisConfig.missMinRecorded)) số cú thuận tay có hình và dùng được."
    }

    /// Added to every answer that rests on video times. Empty when all sessions were checked.
    static func unverifiedNote(_ count: Int) -> String {
        count == 0 ? "" : " Trong đó \(count) buổi chưa kiểm được giờ giữa Watch và video."
    }
}
