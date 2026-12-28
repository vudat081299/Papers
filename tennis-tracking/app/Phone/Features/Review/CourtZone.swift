import Foundation
import TennisCore

/// Where the player stood, by distance from the nearer baseline.
enum CourtZone: String, CaseIterable, Sendable {
    case net, inside, baseline, deep, unknown

    init(depth: Double?) {
        guard let depth else { self = .unknown; return }
        // The service line is 5.485 m inside the baseline.
        if depth <= -5.485 { self = .net } else if depth <= 0 { self = .inside } else { self = depth <= 1 ? .baseline : .deep }
    }

    var title: String {
        switch self {
        case .net: return "Gần lưới"
        case .inside: return "Trong sân"
        case .baseline: return "Sát vạch cuối"
        case .deep: return "Sau vạch hơn 1 m"
        case .unknown: return "Không có vị trí"
        }
    }
}
