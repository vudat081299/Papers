import Foundation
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
        SessionRows.rates(of: review.rows).filter { $0.share != nil }
    }

    var note: String {
        guard let report, let before else { return "" }
        guard purpose == .ground else { return "Kết quả lưu ngay khi bấm." }
        guard hasUsable else {
            return "Các cú này chưa có vị trí trên sân, nên dùng cho tỷ lệ vào sân, chưa giúp biết đứng đâu thì hỏng."
        }
        return Self.note(report, before: before, clear: sessions.flatMap(\.rows).filter { OutcomeQueue.ground.contains($0.kind) && $0.outcome?.isMiss != nil }.count)
    }

    /// How far the answer about running is, which is worked out at the same milestones as the advice.
    /// `before`: the report when the walk started. `clear`: all strokes with a clear result, also of kinds that are scored only in part.
    nonisolated static func note(_ report: ChaseReport, before: ChaseReport, clear: Int) -> String {
        let name = "“\(PlayerQuestion.Subject.running.title)”", look = report.look, waiting = clear - look.have
        let partly = waiting > 0 ? " \(Format.count(waiting)) cú chưa được tính: app chỉ tính loại cú đã chấm từ \(Format.percent(TennisConfig.adviceScored)) số cú có hình trong buổi." : ""
        if look.at != before.look.at {
            return (report.grade == .few ? "App vừa tính lại câu \(name), vẫn chưa đủ để trả lời. Mục Trả lời ghi còn thiếu gì." : "Đã đủ cú để app tính câu \(name). Xem ở mục Trả lời.") + partly
        }
        guard look.have < look.next else { return "Đủ cú rồi. Chấm thêm buổi khác, từ \(TennisConfig.askHintSessions) buổi thì app mới tính câu \(name)." + partly }
        return "Cần thêm ít nhất \(Format.count(max(1, look.next - look.have - waiting))) cú thuận, trái, vô-lê rõ kết quả thì app \(look.isEarly ? "mới tính" : "tính lại") câu \(name)." + partly
    }

    /// Strokes with a clear result on the way to the next advice.
    var goal: AdviceGoal? { purpose == .ground ? advice : nil }
}
