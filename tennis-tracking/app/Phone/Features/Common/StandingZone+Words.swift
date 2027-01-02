import TennisCore

/// The same four places as on the web page.
extension StandingZone {
    var title: String {
        switch self {
        case .inside: return "Trong sân"
        case .near: return "Sát vạch (0–1 m)"
        case .mid: return "Sau vạch 1–2 m"
        case .far: return "Sau vạch hơn 2 m"
        }
    }
}

extension HandKind {
    /// `namesHand`: for a player who has sessions of both hands.
    func title(namesHand: Bool) -> String { kind.title + (namesHand ? " (vợt tay \(hand.title))" : "") }
}

extension LostReport.Cell {
    var title: String {
        let name = HandKind(hand: hand, kind: kind).title(namesHand: isOneOfTwoHands)
        switch scope {
        case .kind: return name
        case .zone(let zone): return "\(name), \(zone.title.lowercased())"
        case .way(let id): return "\(name), kiểu \(id.split(separator: "-").last ?? "")"
        }
    }

    /// What it was compared with.
    var others: String {
        switch scope {
        case .kind: return "Các cú khác"
        case .zone: return "Ở chỗ khác"
        case .way: return "Bằng kiểu khác"
        }
    }

    var rate: Double { Double(misses) / Double(max(1, strokes)) }
    /// `nil` when there is nothing else.
    var otherRate: Double? { otherStrokes == 0 ? nil : Double(otherMisses) / Double(otherStrokes) }
}
