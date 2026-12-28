import Foundation
import TennisCore

/// The most useful thing to do now. A question comes first: until it is answered, the analysis of that session stands still.
enum NextTask: Equatable, Sendable {
    enum Question: Equatable, Sendable {
        case courtLines, clocks, failure
        case wearer(places: Int)

        /// `nil` when the state asks nothing of the player.
        init?(_ state: AnalysisState?) {
            switch state {
            case .needsCalibration: self = .courtLines
            case .needsWearer(let times): self = .wearer(places: times.count)
            case .blocked: self = .clocks
            case .failed: self = .failure
            default: return nil
            }
        }
    }

    case answer(Question, SessionCard)
    /// Filmed forehands without a result, out of these and the ones that have one.
    case recordForehands(open: Int, of: Int, SessionCard)
    /// Strokes marked on the Watch without a result.
    case recordMarked(open: Int, of: Int, SessionCard)
    case waitForWatch(received: Int, of: Int?, SessionCard)

    /// `nil` when nothing is left to do. `rows`: the strokes of the sessions, as far as they are found.
    init?(cards: [SessionCard], states: [String: AnalysisState], rows: [SessionRows]) {
        guard let task = Self.question(cards, states) ?? Self.recording(cards, rows) ?? Self.waiting(cards, states) else { return nil }
        self = task
    }

    private static func question(_ cards: [SessionCard], _ states: [String: AnalysisState]) -> NextTask? {
        for card in cards {
            if let question = Question(states[card.id]) { return .answer(question, card) }
        }
        return nil
    }

    private static func recording(_ cards: [SessionCard], _ rows: [SessionRows]) -> NextTask? {
        func card(_ session: SessionRows) -> SessionCard? { cards.first { $0.id == session.info.sessionID } }
        if let next = OutcomeQueue.sessions(rows).first, let card = card(next.session) {
            return .recordForehands(open: next.open, of: next.total, card)
        }
        // Newest first: a mark is a thought from the court, and it fades.
        for session in rows.reversed() {
            let open = OutcomeQueue.open(session.filmedRows, among: session.marked).count
            let recorded = session.rows.filter { session.marked.contains($0.eventID) && $0.outcome != nil }.count
            if open > 0, let card = card(session) { return .recordMarked(open: open, of: open + recorded, card) }
        }
        return nil
    }

    private static func waiting(_ cards: [SessionCard], _ states: [String: AnalysisState]) -> NextTask? {
        for card in cards {
            if case .waitingForWatch(let received, let total) = states[card.id] { return .waitForWatch(received: received, of: total, card) }
        }
        return nil
    }

    var card: SessionCard {
        switch self {
        case .answer(_, let card), .recordForehands(_, _, let card), .recordMarked(_, _, let card), .waitForWatch(_, _, let card): return card
        }
    }
}

// MARK: Words

extension NextTask {
    /// `isNewest`: the session stands on the same page already, so its day need not be named.
    func title(isNewest: Bool) -> String {
        let session = isNewest ? "Buổi này" : "Buổi \(Format.shortDay(card.date))"
        switch self {
        case .answer(.courtLines, _): return "\(session) cần bạn đánh dấu vạch sân"
        case .answer(.clocks, _): return "\(session) chưa khớp được giờ hai máy"
        case .answer(.failure, _): return "\(session) phân tích gặp lỗi"
        case .answer(.wearer, _): return "\(session) cần biết đâu là bạn"
        case .recordForehands(let open, _, _): return "\(session) còn \(open) cú chưa chấm"
        case .recordMarked(let open, _, _): return "\(session) còn \(open) cú đã đánh dấu chưa chấm"
        case .waitForWatch: return "\(session) đang chờ Watch"
        }
    }

    var remark: String {
        switch self {
        case .answer(.courtLines, _): return "Có vạch sân, app mới tính được chỗ đứng của bạn"
        case .answer(.clocks, _): return "Khớp được giờ, bạn mới xem lại được từng cú"
        case .answer(.failure, _): return "Mở buổi ra để thử lại"
        case .answer(.wearer(let places), _): return places > 1 ? "Còn \(places) chỗ app chưa chắc ai là bạn" : "Chạm vào bạn trong hình là xong"
        case .recordForehands(let open, let all, _): return "Đã chấm \(all - open) trên \(all) cú thuận tay, mỗi cú một chạm"
        case .recordMarked(let open, let all, _): return "Đã chấm \(all - open) trên \(all) cú, mỗi cú một chạm"
        case .waitForWatch(let received, let total, _):
            return (total.map { "Đã nhận \(received) trên \($0) phần. " } ?? "") + "Để hai máy gần nhau và mở app trên Watch"
        }
    }

    /// `nil` when nothing is counted.
    var share: Double? {
        switch self {
        case .answer: return nil
        case .recordForehands(let open, let all, _), .recordMarked(let open, let all, _): return Double(all - open) / Double(max(1, all))
        case .waitForWatch(let received, let total, _): return total.map { Double(received) / Double(max(1, $0)) }
        }
    }

    var button: String {
        switch self {
        case .answer, .waitForWatch: return "Mở"
        case .recordForehands, .recordMarked: return "Chấm"
        }
    }
}
