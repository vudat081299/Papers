import Foundation
import TennisCore

/// The missed forehands of all sessions: how they missed, and where to watch them; and the missed ground strokes on the run and standing.
struct MissedForehands: Equatable, Sendable {
    /// Missed strokes that can be watched, by session, newest first.
    struct Group: Hashable, Sendable {
        /// `nil`: forehands, whatever the player was doing. Otherwise forehands and backhands.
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

    let out: Int
    let net: Int
    let sessions: Int
    let all: Group
    let running: Group
    let standing: Group

    /// `sessions`: oldest first.
    init(_ sessions: [SessionRows]) {
        let missed = sessions.map { session in (session: session, rows: session.rows.filter { Self.isShown($0.kind, $0.outcome, runMPS: $0.runMPS, movement: nil) }) }.filter { !$0.rows.isEmpty }
        let rows = missed.flatMap(\.rows)
        out = rows.filter { $0.outcome == .out }.count
        net = rows.count - out
        self.sessions = missed.count

        func group(_ movement: Movement?) -> Group {
            Group(movement: movement, sessions: sessions.reversed().compactMap { session in
                let count = session.rows.filter { session.filmed.contains($0.eventID) && Self.isShown($0.kind, $0.outcome, runMPS: $0.runMPS, movement: movement) }.count
                return count == 0 ? nil : SessionStrokes(id: session.info.sessionID, date: session.info.startedDate, count: count)
            })
        }
        all = group(nil)
        running = group(.running)
        standing = group(.standing)
    }

    static func isShown(_ kind: StrokeKind, _ outcome: ShotOutcome?, runMPS: Double?, movement: Movement?) -> Bool {
        guard outcome?.isMiss == true else { return false }
        return movement == nil ? kind == .forehand : [.forehand, .backhand].contains(kind) && runMPS.map(TrackSmoother.movement) == movement
    }

    var total: Int { out + net }
    /// Fewer would make a share jump with every new stroke.
    var isShare: Bool { total >= TennisConfig.unusualMinStrokes }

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
