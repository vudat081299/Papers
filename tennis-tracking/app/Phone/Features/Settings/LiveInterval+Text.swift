import TennisCore

extension LiveInterval {
    var name: String { Format.number(seconds, digits: self == .fifth ? 1 : 0) + " giây" }

    /// What `LivePlayhead` makes of it with a good connection.
    var expectedDelay: String {
        switch self {
        case .fifth: return "chừng nửa giây"
        case .second: return "1–2 giây"
        case .twoSeconds: return "2–4 giây"
        case .fiveSeconds: return "5–10 giây"
        }
    }
}
