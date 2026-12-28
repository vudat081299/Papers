import Foundation
import TennisCore

/// The missed forehands of all sessions: how they missed, and where to watch them.
struct MissedForehands: Equatable, Sendable {
    /// Missed strokes that can be watched, by session, newest first.
    struct Group: Hashable, Sendable {
        /// `nil`: whatever the player was doing.
        let movement: Movement?
        let sessions: [SessionStrokes]

        var title: String {
            switch movement {
            case .running: return "Hỏng lúc đang chạy"
            case .standing: return "Hỏng lúc đã đứng lại"
            default: return "Cú thuận tay hỏng"
            }
        }
    }

    /// Fewer would make a share jump with every new stroke.
    static let minForShare = TennisConfig.unusualMinStrokes

    let out: Int
    let net: Int
    let sessions: Int
    let all: Group
    let running: Group
    let standing: Group

    /// `sessions`: oldest first.
    init(_ sessions: [SessionRows]) {
        let missed = sessions.map { session in (session: session, rows: session.rows.filter(Self.isOne)) }.filter { !$0.rows.isEmpty }
        let rows = missed.flatMap(\.rows)
        out = rows.filter { $0.outcome == .out }.count
        net = rows.count - out
        self.sessions = missed.count

        func group(_ movement: Movement?) -> Group {
            Group(movement: movement, sessions: missed.reversed().filter(\.session.hasClips).compactMap { session, rows in
                let count = rows.filter { movement == nil || $0.movement == movement }.count
                return count == 0 ? nil : SessionStrokes(id: session.info.sessionID, date: session.info.startedDate, count: count)
            })
        }
        all = group(nil)
        running = group(.running)
        standing = group(.standing)
    }

    private static func isOne(_ row: ShotRow) -> Bool { row.kind == .forehand && row.outcome?.isMiss == true }

    var total: Int { out + net }
    var isShare: Bool { total >= Self.minForShare }

    /// Dots to draw: out of a hundred, or one for each stroke while there are few.
    var dots: (out: Int, net: Int) {
        guard isShare else { return (out, net) }
        let share = Int((Double(out) / Double(total) * 100).rounded())
        return (share, 100 - share)
    }

    var scope: String {
        isShare ? "Cứ 100 cú thuận tay hỏng, đếm từ \(Format.count(total)) cú, \(sessions) buổi" : "\(total) cú thuận tay hỏng, \(sessions) buổi. Còn ít nên chưa tính tỷ lệ"
    }
}
