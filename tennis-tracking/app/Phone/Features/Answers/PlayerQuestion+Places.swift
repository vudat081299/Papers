import Foundation
import TennisCore

extension PlayerQuestion {
    /// How often forehands and backhands were missed from each place. It counts and compares nothing.
    static func placesOfMisses(_ sessions: [SessionRows]) -> PlayerQuestion {
        let question = "Đứng đâu thì tôi hỏng?"
        let explanation = [
            "Chỉ tính cú rõ kết quả và thấy được chỗ đứng, trong những buổi đã chấm từ "
                + "\(Format.percent(TennisConfig.adviceScored)) số cú có hình của loại ấy. Dưới \(TennisConfig.adviceMinStrokes) cú thì chỉ đếm, chưa tính phần trăm.",
            "Đây là đếm, chưa phải so sánh. Chỗ nào làm mất nhiều bóng hơn hẳn thì app nói ở đầu trang.",
        ]
        let kinds = [StrokeKind.forehand, .backhand].compactMap { kind in ZoneMisses(kind, in: sessions) }
        let shares = kinds.flatMap { kind in kind.places.compactMap(\.share) }
        let figures = kinds.map { Figure(title: $0.kind.title, picture: .misses($0.places)) }
        let count = kinds.flatMap(\.places).reduce(0) { $0 + $1.strokes }
        guard let low = shares.min(), let high = shares.max(), let first = kinds.first else {
            return PlayerQuestion(question, answer: count == 0 ? "Chưa chấm đủ buổi nào" : "Chưa đủ cú",
                                  scope: "Cần \(TennisConfig.adviceMinStrokes) cú cùng loại ở một chỗ, có kết quả rõ.",
                                  isWaiting: true, page: Page(title: "Chỗ đứng khi hỏng", figures: figures, explanation: explanation))
        }
        let range = [low, high].map(Format.percent)
        return PlayerQuestion(question, answer: range[0] == range[1] ? "Hỏng \(range[0])" : "Hỏng \(range[0]) tới \(range[1]), tuỳ chỗ",
                              scope: "\(Format.count(count)) cú, chỉ đếm, chưa so", picture: .misses(first.places),
                              page: Page(title: "Chỗ đứng khi hỏng", figures: figures, explanation: explanation))
    }
}

private extension ZoneMisses {
    init?(_ kind: StrokeKind, in sessions: [SessionRows]) {
        let scored = sessions.map { $0.adviceStrokes().filter { $0.kind == kind } }.filter(Advice.isScored)
        self.init(kind, scored.joined().map { (Advice.zone($0.depthM), $0.outcome) })
    }
}
