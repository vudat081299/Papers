import TennisCore

/// A clear part of the ground where strokes are hit that is outside the picture. Strokes from there get no place.
struct MissingGround: Equatable, Sendable {
    private enum Side: Equatable, Sendable { case left, right }
    private enum Turn: Equatable, Sendable { case left, right, down, none }

    /// As in the picture; `nil`: on both sides.
    private let side: Side?
    /// Rather behind the baseline than inside the court.
    private let isBehind: Bool
    private let way: Turn
    private let place: CameraPlace

    /// Share of the ground; less than this is a square metre here and there.
    private static let least = 0.1

    /// `nil` when nearly all of it is in the picture.
    init?(_ record: CalibrationRecord) {
        guard let map = Homography(m: record.homography) else { return nil }
        let (width, height) = (record.imageWidth, record.imageHeight)
        let hidden = StrikeZone.ground.filter { ground in
            let image = map.toImage(ground)
            return !map.isInFront(court: ground) || !(0...width).contains(image.x) || !(0...height).contains(image.y)
        }
        let all = Double(StrikeZone.ground.count)
        guard Double(hidden.count) >= Self.least * all else { return nil }
        place = record.cameraPlace
        isBehind = hidden.filter { $0.x < 0 }.count * 2 > hidden.count

        let across = Stats.median(hidden.map(\.y)) / Court.width
        // From the net, the player's left is on the right of the picture.
        side = across < 0.35 ? (place == .corner ? .left : .right) : across > 0.65 ? (place == .corner ? .right : .left) : nil

        let ahead = hidden.filter(map.isInFront(court:)).map(map.toImage)
        let ways: [(Turn, Int)] = [(.left, ahead.filter { $0.x < 0 }.count), (.right, ahead.filter { $0.x > width }.count),
                                   (.down, ahead.filter { $0.y > height && (0...width).contains($0.x) }.count)]
        let most = ways.max { $0.1 < $1.1 }
        // Ground behind the phone comes into the picture only when it stands further back.
        way = most.map { $0.1 * 2 >= hidden.count ? $0.0 : .none } ?? .none
    }

    var title: String {
        let corner = side.map { "góc \($0 == .left ? "trái" : "phải")" } ?? "một phần"
        return "Máy không thấy \(corner) \(isBehind ? "sau vạch cuối" : "gần vạch cuối"): cú đánh ở đó sẽ không có chỗ đứng"
    }

    var turn: String {
        switch way {
        case .left: return "Xoay máy sang trái một chút"
        case .right: return "Xoay máy sang phải một chút"
        case .down: return "Chúc máy xuống một chút"
        case .none: return place == .corner ? "Lùi máy ra xa hoặc nâng cao hơn" : "Nâng máy cao hơn"
        }
    }

    /// What helps, the easiest first. `canWiden`: the phone could film at 0.5×.
    func remedy(canWiden: Bool) -> String {
        var ways = [turn]
        if canWiden { ways.append("dùng 0,5×") }
        if way != .none { ways.append(place == .corner ? "lùi ra xa, nâng cao hơn" : "nâng cao hơn") }
        return ways.joined(separator: ", hoặc ") + ". Rồi đánh dấu lại vạch."
    }
}
