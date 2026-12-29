import TennisCore

/// What the results recorded so far have brought.
extension OutcomeWalk {
    /// Of all strokes this walk is about, also those given a result on another day.
    var share: Double {
        let open = (ids ?? []).filter { review.item($0)?.outcome == nil }.count
        let recorded = tally.recorded
        return recorded + open == 0 ? 0 : Double(recorded) / Double(recorded + open)
    }

    /// What has been recorded of the strokes this walk is about, for its end.
    var tally: OutcomeTally {
        OutcomeTally(review.items.filter { item in purpose == .ground ? item.isGround : ids?.contains(item.id) == true })
    }

    /// A kind at a time.
    var rates: [KindRate] {
        Advice.rates(review.rows.map { AdviceStroke(id: $0.eventID, t: 0, kind: $0.kind, outcome: $0.outcome) }).filter { $0.share != nil }
    }

    var note: String {
        guard let report, let before else { return "" }
        guard purpose == .ground else { return "Kết quả lưu ngay khi bấm." }
        guard hasUsable else {
            return "Các cú này chưa có vị trí trên sân, nên dùng cho tỷ lệ vào sân, chưa giúp biết đứng đâu thì hỏng."
        }
        return OutcomeQueue.note(report, before: before)
    }

    /// Usable forehands on the way to the next answer. `nil` when recording more is not what is missing.
    var goal: (done: Int, total: Int)? {
        guard purpose == .ground, hasUsable, let report, report.verdict != .tooManyUnsure, let next = report.nextLook else { return nil }
        let done = report.available + report.unfinished
        return done < next ? (done, next) : nil
    }
}
