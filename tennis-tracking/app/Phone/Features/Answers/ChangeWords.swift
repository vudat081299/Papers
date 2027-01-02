import Foundation
import TennisCore

/// How sure a difference is, in the same words for every question: clear, a hint, nothing seen; what is missing is said by the question itself.
enum ChangeWords {
    static let noCause = "Đi cùng nhau, chưa chắc cái nào gây ra."
    static let small = "Khác biệt nhỏ thì chừng này cú chưa thấy được."

    /// A hint is never said like a conclusion.
    static func headline(_ grade: LostReport.Grade, _ found: String) -> String {
        grade == .hint ? "Có dấu hiệu " + found.prefix(1).lowercased() + found.dropFirst() : found
    }

    /// “khoảng 6 điểm phần trăm (có thể từ 1 tới 12)”: in the direction of `d`, so an end beyond 0 has a minus.
    /// `isLog`: the change was worked out on the scale of logarithms, and is said as a share.
    static func size(_ change: PooledSlope, unit: String, isLog: Bool = false) -> String {
        guard let d = change.d else { return "" }
        func told(_ value: Double) -> Double { (isLog ? exp(value) - 1 : value) * (d < 0 ? -1 : 1) }
        let middle = about(told(d)) + unit
        guard let range = change.range else { return middle + " (chưa đủ đều giữa các buổi để nêu khoảng)" }
        let ends = [told(range.lowerBound), told(range.upperBound)].sorted()
        return middle + " (có thể từ \(signed(ends[0])) tới \(signed(ends[1])))"
    }

    /// “khoảng 6”, whatever the direction.
    static func about(_ share: Double) -> String {
        let value = abs(share) * 100
        return value < 1 ? "dưới 1" : "khoảng \(whole(value))"
    }

    private static func signed(_ share: Double) -> String {
        let value = whole(share * 100)
        return value < 0 ? "−\(-value)" : "\(value)"
    }

    /// A number that is too large for an `Int` must not end the app.
    private static func whole(_ value: Double) -> Int { value.isNaN ? 0 : Int(min(max(value, -1e6), 1e6).rounded()) }

    static func basis(_ change: PooledSlope) -> String {
        "Dựa trên \(Format.count(change.strokes)) cú trong \(change.sessions) buổi; \(change.same) buổi cho thấy cùng một chiều."
    }

    static func mixed(_ mixed: MixedWays?) -> String {
        switch mixed {
        case nil: return ""
        case .unsure: return "Các kiểu cú chưa tách rõ nhau, nên khác biệt này có thể chỉ là do lẫn hai kiểu."
        case .few: return "Chưa đủ cú để biết bạn có mấy kiểu, nên khác biệt này có thể chỉ là do lẫn hai kiểu."
        case MixedWays.none?: return "Chưa có đường cổ tay, nên app không biết các cú này có cùng kiểu không."
        }
    }
}
