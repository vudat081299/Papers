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

extension LostReport.Cell {
    var title: String {
        switch scope {
        case .kind: return kind.title
        case .zone(let zone): return "\(kind.title), \(zone.title.lowercased())"
        case .way(let id): return "\(kind.title), kiểu \(id.split(separator: "-").last ?? "")"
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
