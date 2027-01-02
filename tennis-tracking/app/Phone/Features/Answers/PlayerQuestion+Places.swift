import Foundation
import TennisCore

extension PlayerQuestion {
    /// How often forehands and backhands were missed from each place, in the sessions that the advice looks at. It counts and compares nothing.
    static func placesOfMisses(_ sessions: [SessionRows]) -> PlayerQuestion {
        let rules = [
            "Tính trên đúng các buổi mà lời khuyên ở đầu trang đang dùng: tới mốc tính gần nhất, nhiều nhất \(TennisConfig.adviceSessions) buổi.",
            "Chỉ tính cú rõ kết quả và thấy được chỗ đứng, trong những buổi đã chấm từ "
                + "\(Format.percent(TennisConfig.adviceScored)) số cú có hình của loại ấy. Dưới \(TennisConfig.adviceMinStrokes) cú thì chỉ đếm, chưa tính phần trăm.",
            "Đây là đếm, chưa phải so sánh. Chỗ nào làm mất nhiều bóng hơn hẳn thì app nói ở đầu trang.",
        ]
        let hasBothHands = Set(sessions.map(\.info.racketHand)).count > 1
        let all = Advice.places(sessions.map { $0.adviceStrokes() })
        // Of a kind that most sessions score only in part, even the count would name the places of the misses that were picked.
        let partly = all.filter { $0.missing == .scored }.map { $0.own.title(namesHand: hasBothHands) }
        let kinds = all.filter { $0.missing != .scored }.map { own in
            (title: own.own.title(namesHand: hasBothHands), places: own.zones.filter { $0.count.strokes > 0 }.map(MissRate.init))
        }.filter { !$0.places.isEmpty }
        let explanation = (partly.isEmpty ? [] : ["\(partly.joined(separator: ", ")): nhiều buổi mới chấm một phần, thường là cú hỏng, nên chưa tính."]) + rules
        let shares = kinds.flatMap { kind in kind.places.compactMap(\.share) }
        let figures = kinds.map { Figure(title: $0.title, picture: .misses($0.places)) }
        let count = kinds.flatMap(\.places).reduce(0) { $0 + $1.strokes }
        guard let low = shares.min(), let high = shares.max() else {
            let said = if !partly.isEmpty {
                ("Nhiều buổi chấm chưa đủ", "Hãy chấm từ \(Format.percent(TennisConfig.adviceScored)) số cú có hình của mỗi loại.")
            } else if count == 0, all.contains(where: { $0.missing == .video }) {
                ("Chưa biết bạn đứng đâu", "Cần quay video, đánh dấu vạch sân, và đánh ở nửa sân gần máy.")
            } else {
                (count == 0 ? "Chưa chấm đủ buổi nào" : "Chưa đủ cú", "Cần \(TennisConfig.adviceMinStrokes) cú cùng loại ở một chỗ, có kết quả rõ.")
            }
            return PlayerQuestion(.places, answer: said.0, scope: said.1,
                                  isWaiting: true, page: Page(figures: figures, explanation: explanation))
        }
        let range = [low, high].map(Format.percent)
        return PlayerQuestion(.places, answer: range[0] == range[1] ? "Hỏng \(range[0])" : "Hỏng \(range[0]) tới \(range[1]), tuỳ chỗ",
                              scope: "\(Format.count(count)) cú, chỉ đếm, chưa so",
                              page: Page(figures: figures, explanation: explanation))
    }
}
