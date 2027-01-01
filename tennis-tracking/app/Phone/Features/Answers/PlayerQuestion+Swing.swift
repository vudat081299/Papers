import Foundation
import TennisCore

extension PlayerQuestion {
    /// BQ3 for the forehands of the newest session that has enough of them. `sessions`: oldest first.
    static func swingSpeed(_ sessions: [SessionRows]) -> PlayerQuestion {
        let explanation = [
            "Watch đo cổ tay xoay nhanh tới đâu, tính bằng độ mỗi giây. Đây không phải tốc độ bóng, và không nói cú đó hay hay dở.",
            "Phần đậm là một nửa số cú nằm gần giữa nhất. Phần ấy hẹp nghĩa là các cú đều tay.",
            "Chỉ đo được khi đeo Watch ở tay cầm vợt.",
        ]
        // On the other wrist the Watch measures another movement.
        let forehands = sessions.filter(\.info.measuresSwing).map { session in (session: session, rows: session.rows.filter { $0.kind == .forehand }) }
        for (session, rows) in forehands.reversed() {
            guard let spread = SessionSummary.swing(rows) else { continue }
            let picture = AnswerPicture.speeds(rows.map(\.swingDPS), half: spread.q1...spread.q3)
            let day = session.info.startedDate.map { ", buổi " + Format.shortDay($0) } ?? ""
            return PlayerQuestion(.swing, answer: "\(Format.number(spread.q1)) đến \(Format.swing(spread.q3))", scope: "một nửa trong \(spread.n) cú thuận tay\(day)",
                                  page: Page(figures: [
                                      Figure(remark: "Cú ở giữa: \(Format.swing(spread.median)).", picture: picture),
                                  ], explanation: explanation))
        }
        let isOnOtherWrist = forehands.isEmpty && !sessions.isEmpty
        let most = forehands.map(\.rows.count).max() ?? 0
        return PlayerQuestion(.swing, answer: isOnOtherWrist ? "Không đo được" : "Chưa đủ cú",
                              scope: isOnOtherWrist ? "Watch đeo ở tay không cầm vợt nên không đo được cú vung."
                                  : "Cần \(TennisConfig.swingMinStrokes) cú thuận tay trong một buổi, buổi nhiều nhất có \(most).",
                              isWaiting: true, progress: isOnOtherWrist ? nil : AnswerGoal(title: "Cú thuận tay", done: most, goal: TennisConfig.swingMinStrokes),
                              page: Page(explanation: explanation))
    }
}
