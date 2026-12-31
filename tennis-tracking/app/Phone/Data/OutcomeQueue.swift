import Foundation
import TennisCore

/// Which strokes to record next, so that few taps go a long way.
enum OutcomeQueue {
    /// Forehands without a result. The ones the miss analysis can use come first, each group in time order.
    static func forehands(_ rows: [ShotRow]) -> [String] {
        let open = rows.filter { $0.kind == .forehand && $0.outcome == nil }.sorted { $0.minute < $1.minute }
        return (open.filter(countsForMisses) + open.filter { !countsForMisses($0) }).map(\.eventID)
    }

    /// The kinds the advice counts, one after another: a kind counts only once nearly all of it has a result.
    static let ground: [StrokeKind] = [.forehand, .backhand, .forehandVolley, .backhandVolley]

    static func ground(_ rows: [ShotRow]) -> [String] {
        forehands(rows) + ground.dropFirst().flatMap { kind in open(rows, among: Set(rows.filter { $0.kind == kind }.map(\.eventID))) }
    }

    static func open(_ rows: [ShotRow], among ids: Set<String>) -> [String] {
        rows.filter { ids.contains($0.eventID) && $0.outcome == nil }.sorted { $0.minute < $1.minute }.map(\.eventID)
    }

    /// Sessions that still have filmed strokes of these kinds without a result; `total`: with the ones that have one. A session already
    /// begun comes first, since a half recorded kind counts for nothing; then the ones that help the miss analysis most.
    static func sessions(_ sessions: [SessionRows]) -> [(session: SessionRows, open: Int, total: Int)] {
        sessions.map { session -> (session: SessionRows, isBegun: Int, usable: Int, open: Int) in
            let isBegun = ground.contains { kind in
                let own = session.rows.filter { $0.kind == kind }
                let known = own.filter { $0.outcome != nil }.count
                return known > 0 && Double(known) < TennisConfig.adviceScored * Double(own.filter(\.isDue).count)
            }
            let open = session.filmedRows.filter { ground.contains($0.kind) && $0.outcome == nil }
            return (session, isBegun ? 1 : 0, open.filter(countsForMisses).count, open.count)
        }
        .filter { $0.open > 0 }
        .sorted { ($0.isBegun, $0.usable, $0.open) > ($1.isBegun, $1.usable, $1.open) }
        .map { next in (next.session, next.open, next.open + next.session.rows.filter { ground.contains($0.kind) && $0.outcome != nil }.count) }
    }

    /// What the walk says about the miss analysis. `before`: the report when the walk started.
    static func note(_ report: MissReport, before: MissReport) -> String {
        let waiting = SessionRows.unfinishedNote(report.unfinished)
        switch report.verdict {
        case .tooManyUnsure:
            return "Bạn chấm “Không rõ” cho \(report.unsureCount) trên \(report.recordedCount) cú thuận tay, nên app chưa tính được “hỏng khi nào”. Phóng to hình và xem chậm để ít cú “Không rõ” hơn; vẫn chấm mọi cú, đừng chỉ chọn cú dễ nhìn." + waiting
        case .notEnough:
            return "Cần thêm ít nhất \(max(1, needed(report) - report.unfinished)) cú thuận tay rõ kết quả thì app mới tính “hỏng khi nào”." + waiting
        case .moreMisses, .fewerMisses, .noDifferenceSeen:
            if report.n != before.n || before.verdict == .notEnough || before.verdict == .tooManyUnsure {
                return "Đã đủ cú để app tính câu trả lời “hỏng khi nào”. Xem ở mục Trả lời." + waiting
            }
            return "Cần thêm ít nhất \(max(1, needed(report) - report.unfinished)) cú thuận tay rõ kết quả thì app mới tính “hỏng khi nào” lần tiếp theo." + waiting
        }
    }

    /// Known place, and clearly running or clearly standing.
    static func countsForMisses(_ row: ShotRow) -> Bool {
        guard row.kind == .forehand, row.depthM != nil, let speed = row.runMPS else { return false }
        return TrackSmoother.movement(speed) != .between
    }

    /// Usable forehands still missing before the app can say anything, or say anything new.
    static func needed(_ report: MissReport) -> Int {
        let groups = report.verdict == .notEnough
            ? max(0, TennisConfig.missMinGroup - report.runningCount) + max(0, TennisConfig.missMinGroup - report.standingCount) : 0
        return max(groups, (report.nextLook ?? 0) - report.available)
    }
}
