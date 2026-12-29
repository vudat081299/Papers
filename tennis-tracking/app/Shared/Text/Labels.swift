import Foundation
import TennisCore

extension StrokeKind {
    /// Kinds a player can choose when correcting a stroke.
    static let playable: [StrokeKind] = [.forehand, .backhand, .forehandVolley, .backhandVolley, .overhead]

    /// Said once, where the kinds are listed.
    static let note = "Giao bóng và cú đập chung một loại. Cú cắt được gọi là thuận tay, trái tay hoặc vô-lê; app hay lẫn cú cắt với vô-lê."

    var title: String {
        switch self {
        case .forehand: return "Thuận tay"
        case .backhand: return "Trái tay"
        case .forehandVolley: return "Vô-lê thuận tay"
        case .backhandVolley: return "Vô-lê trái tay"
        case .overhead: return "Giao bóng, đập"
        case .none: return "Không phải cú đánh"
        case .unknown: return "Chưa rõ"
        }
    }

    /// For two columns on a phone.
    var shortTitle: String {
        switch self {
        case .forehandVolley: return "Vô-lê thuận"
        case .backhandVolley: return "Vô-lê trái"
        case .overhead: return "Giao, đập"
        default: return title
        }
    }

    /// The same shapes as `KindShape`, for menus.
    var symbol: String {
        switch self {
        case .forehand: return "circle.fill"
        case .backhand: return "square.fill"
        case .forehandVolley: return "diamond.fill"
        case .backhandVolley: return "arrowtriangle.down.fill"
        case .overhead: return "star.fill"
        case .none: return "nosign"
        case .unknown: return "circle.dashed"
        }
    }
}

extension ShotOutcome {
    static let buttons: [ShotOutcome] = [.in, .out, .net, .unsure]

    var title: String {
        switch self {
        case .in: return "Vào"
        case .net: return "Lưới"
        case .out: return "Ngoài"
        case .unsure: return "Không rõ"
        }
    }

    var symbol: String {
        switch self {
        case .in: return "checkmark"
        case .net: return "squareshape.split.3x3"
        case .out: return "arrow.right.to.line"
        case .unsure: return "questionmark"
        }
    }
}

enum CourtNames {
    private static let across = [
        "near_base": "Vạch cuối gần máy",
        "near_service": "Vạch giao bóng gần máy",
        "net": "Chân lưới",
        "far_service": "Vạch giao bóng phía xa",
        "far_base": "Vạch cuối phía xa",
    ]
    /// The phone at the net looks at the player: the same lines, only those of the player's half.
    private static let acrossFromNet = ["near_base": "Vạch cuối phía bạn đứng", "near_service": "Vạch giao bóng phía bạn đứng"]
    private static let along = [
        "left_doubles": "biên đôi bên trái",
        "left_singles": "biên đơn bên trái",
        "center": "vạch giữa",
        "mark": "dấu ngắn ở giữa",
        "right_singles": "biên đơn bên phải",
        "right_doubles": "biên đôi bên phải",
    ]

    /// Left and right as in the picture. The names in the files are those of someone who stands behind the near baseline.
    static func title(_ name: String, from place: CameraPlace = .corner) -> String {
        let across = place == .corner ? across : acrossFromNet
        for (key, value) in across where name.hasPrefix(key + "_") {
            let rest = String(name.dropFirst(key.count + 1))
            if let side = along[rest == "center" && key.hasSuffix("base") ? "mark" : place == .corner ? rest : swapped(rest)] { return "\(value), \(side)" }
        }
        return name
    }

    private static func swapped(_ side: String) -> String {
        side.hasPrefix("left_") ? "right_" + side.dropFirst(5) : side.hasPrefix("right_") ? "left_" + side.dropFirst(6) : side
    }
}
