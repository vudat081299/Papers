import Foundation
import TennisCore

/// What all sessions together say to do: where the balls are lost, what to try next, which strokes of a session to watch.
struct SeasonAdvice: Equatable, Sendable {
    let lost: LostReport
    let practice: NextPractice
    private let strokes: [String: [AdviceStroke]]

    struct Pick: Equatable, Hashable, Sendable {
        let stroke: String
        let reason: ReviewReason
    }

    /// `sessions`: oldest first.
    init(_ sessions: [SessionRows], ways: StrokeWays.Ways) {
        let all = sessions.map { (id: $0.info.sessionID, strokes: $0.adviceStrokes(ways[$0.info.sessionID] ?? [:])) }
        lost = Advice.lost(all.map(\.strokes))
        practice = Advice.next(lost)
        strokes = Dictionary(all.map { ($0.id, $0.strokes) }, uniquingKeysWith: { $1 })
    }

    func review(_ session: String) -> [Pick] {
        Advice.review(strokes[session] ?? [], lost).map { Pick(stroke: $0.id, reason: $0.reason) }
    }
}

extension SessionRows {
    func adviceStrokes(_ ways: [String: AdviceStroke.Way] = [:]) -> [AdviceStroke] {
        rows.map { row in
            AdviceStroke(id: row.eventID, t: Advice.seconds(minute: row.minute), kind: row.kind, outcome: row.outcome, depthM: row.depthM, runMPS: row.runMPS, way: ways[row.eventID],
                         isMarked: marked.contains(row.eventID), canWatch: filmed.contains(row.eventID), filmed: row.filmed, hand: info.racketHand)
        }
    }

    /// Balls in, a kind at a time; the first one is the number of the session.
    var rates: [KindRate] { Self.rates(of: rows) }

    /// The page of a session and the end of recording results say the same.
    static func rates(of rows: [ShotRow]) -> [KindRate] {
        Advice.rates(rows.map { AdviceStroke(id: $0.eventID, t: 0, kind: $0.kind, outcome: $0.outcome, filmed: $0.filmed) })
    }
}

extension ReviewReason {
    var words: String {
        switch self {
        case .marked: return "Bạn đã bấm Mark"
        case .lost: return "Đúng chỗ bạn mất nhiều bóng nhất"
        case .pair: return "Cùng chỗ, để so với cú trên"
        case .odd: return "Tay đi khác mọi kiểu quen của bạn"
        case .running: return "Đánh lúc đang chạy"
        case .miss: return "Cú hỏng gần cuối buổi"
        }
    }
}
