/// How serious a message is, or how well something is prepared; decides its colour and symbol everywhere.
enum Severity: Sendable {
    case good, info, warning, error

    var symbol: String {
        switch self {
        case .good: return "checkmark.circle.fill"
        case .info: return "info.circle.fill"
        case .warning: return "exclamationmark.triangle.fill"
        case .error: return "xmark.octagon.fill"
        }
    }
}
