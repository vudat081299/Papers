import Foundation
import TennisCore

/// Where the phone stands, and what follows from it: what it should see, how tall a player should look, and the drawing to drag from.
enum CourtGuide {
    /// As the player sees it, facing the net.
    enum Side: String, CaseIterable, Sendable {
        case left, right

        static func forehand(of hand: Hand) -> Side { hand == .right ? .right : .left }
    }

    /// What the phone is turned to wherever it stands: the middle of the player's own half, near the baseline. So 1× from 7 m behind a corner
    /// still holds the whole court, and 1× from beside the net the two metres behind the baseline.
    static let aim = Point2(x: 2, y: Court.width / 2)

    /// The recommended places: behind the corner, or beside the post of the net.
    static func spot(_ place: CameraPlace, _ side: Side, _ lens: CameraLens) -> Point2 {
        let post = 0.9
        switch place {
        case .corner: return Point2(x: -Double(distance(lens)), y: side == .left ? 0 : Court.width)
        case .net: return Point2(x: Court.length / 2, y: side == .left ? -post : Court.width + post)
        }
    }

    /// The recommended place behind the left corner; the right one mirrors it.
    static func camera(_ lens: CameraLens) -> PlacedCamera { Stand(.corner, .left, lens).camera }
    /// Beside the left post. At 0.5× the player is half as large from there, and where the feet are twice as uncertain.
    static let atNet = Stand(.net, .left, .wide).camera

    /// Metres behind the baseline, to say out loud.
    static func distance(_ lens: CameraLens) -> Int { lens == .ultraWide ? 6 : wideDistance }

    /// First whole metre from which 1× sees all four corners and the two metres behind the baseline, where most strokes are hit.
    private static let wideDistance: Int = {
        let needed = [0, Court.width].flatMap { side in [-2, 0, Court.length].map { Point2(x: $0, y: side) } }
        return (4...20).first { distance in
            needed.allSatisfy(PlacedCamera(eye: Point2(x: -Double(distance), y: 0), aim: aim, lens: .wide).sees)
        } ?? 20
    }()

    /// How tall a small adult in the middle of the near baseline looks from the recommended place. Smaller means standing further away.
    /// At 0.5× one place is recommended, so from anywhere the player has to look as tall as from there.
    static func leastShare(_ lens: CameraLens, _ place: CameraPlace = .corner) -> Double {
        (place == .net && lens == .wide ? atNet : camera(lens)).share(of: 1.5, at: Point2(x: 0, y: Court.width / 2))
    }

    /// The own half, with the two metres behind the baseline.
    private static let ownHalf = CameraPlace.handles.compactMap(Court.position) + [0, Court.width].map { Point2(x: -2, y: $0) }
}

extension CourtGuide {
    /// Where the player says the phone stands. Roughly: it only starts the drawing of the lines and picks the words.
    struct Stand: Equatable, Sendable {
        var spot: Point2
        var lens: CameraLens

        init(spot: Point2, lens: CameraLens = .wide) { (self.spot, self.lens) = (spot, lens) }
        init(_ place: CameraPlace = .corner, _ side: Side = .left, _ lens: CameraLens = .wide) { self.init(spot: CourtGuide.spot(place, side, lens), lens: lens) }

        /// Behind the player or in front of them. That is also whether left on the court is left in the picture.
        var place: CameraPlace { spot.x > aim.x ? .net : .corner }
        /// The recommended place there, unless it is on that side of the player already.
        func turned(to place: CameraPlace) -> Stand { place == self.place ? self : Stand(place, side, lens) }
        /// The phone was carried there: lines and people were seen from somewhere else. Close by, only the drawing is put right.
        func isElsewhere(than old: Stand) -> Bool { place != old.place || spot.distance(to: old.spot) > 3 }
        var side: Side { spot.y < Court.width / 2 ? .left : .right }
        var camera: PlacedCamera { PlacedCamera(eye: spot, aim: aim, lens: lens) }

        func seesOwnHalf(_ lens: CameraLens) -> Bool { ownHalf.allSatisfy(Stand(spot: spot, lens: lens).camera.sees) }

        /// Where the drawing begins, in 0…1 units of the picture. Close to the court some ends of lines are far outside the picture, out of reach
        /// of a finger, so it is drawn as from further back.
        func image(of names: [String]) -> [(name: String, point: Point2)] {
            let reach = -0.2...1.2
            var found: [(name: String, point: Point2)] = []
            for step in 0..<12 {
                let back = pow(1.2, Double(step))
                let eye = Point2(x: aim.x + (spot.x - aim.x) * back, y: aim.y + (spot.y - aim.y) * back)
                let camera = PlacedCamera(eye: eye, aim: aim, lens: lens)
                found = names.compactMap { name in Court.position(named: name).flatMap { camera.image(of: $0) }.map { (name, $0) } }
                if found.count == names.count, found.allSatisfy({ reach.contains($0.point.x) && reach.contains($0.point.y) }) { break }
            }
            return found
        }
    }
}

// MARK: In words

extension CourtGuide.Stand {
    /// Metres beside or behind the court where nobody would put a phone.
    static let reach = (behind: 8.0, beside: 4.5)

    /// The nearest place beside the court: on it the phone would be in the way.
    static func nearest(to point: Point2) -> Point2 {
        let gap = 0.5
        let x = min(max(point.x, -reach.behind), Court.length + reach.behind), y = min(max(point.y, -reach.beside), Court.width + reach.beside)
        let ways = [(x + gap, Point2(x: -gap, y: y)), (Court.length + gap - x, Point2(x: Court.length + gap, y: y)),
                    (y + gap, Point2(x: x, y: -gap)), (Court.width + gap - y, Point2(x: x, y: Court.width + gap))]
        guard let nearest = ways.min(by: { $0.0 < $1.0 }), nearest.0 > 0 else { return Point2(x: x, y: y) }
        return nearest.1
    }

    /// As the player would say it.
    var words: String {
        let name = side == .left ? "trái" : "phải", net = Court.length / 2
        if spot.x < 0 {
            let away = max(1, Int((-spot.x).rounded()))
            let isMiddle = abs(spot.y - Court.width / 2) < Court.width / 6
            return (isMiddle ? "Sau giữa vạch cuối" : "Sau góc \(name)") + ", cách \(away) m"
        }
        if abs(spot.x - net) <= 1.5 { return "Cạnh cột \(name) của lưới" }
        if spot.x < net { return "Bên \(name) sân" }
        return spot.x <= Court.length ? "Bên kia lưới, phía \(name)" : "Sau vạch cuối bên kia"
    }

    /// The most important thing to know about the place.
    struct Remark: Equatable, Sendable {
        let severity: Severity
        let title: String
        let text: String
    }

    /// `canWiden`: the phone has the 0.5× lens.
    func remark(canWiden: Bool) -> Remark? {
        if spot.x > Court.length / 2 + 1.5 {
            return Remark(severity: .warning, title: "Máy ở xa bạn", text: "Chỗ đứng có thể lệch 1–3 m. Đặt ở nửa sân của bạn thì chắc hơn.")
        }
        if !seesOwnHalf(lens) {
            let isWide = lens == .ultraWide || !canWiden
            return Remark(severity: .info, title: "Hình có thể thiếu một góc sân", text: isWide ? "Lùi máy ra một chút." : "Lùi máy ra, hoặc dùng 0,5×.")
        }
        if place == .net {
            return Remark(severity: .info, title: "Khó thấy bóng rơi bên sân đối thủ",
                          text: "Cú hỏng thì bấm Mark trên Watch để chấm sau. Nên đặt máy cao 2–3 m." + (lens == .ultraWide && seesOwnHalf(.wide) ? " Dùng 1× thì thấy bạn to hơn." : ""))
        }
        return nil
    }
}

@MainActor
extension AppSettings {
    /// As the camera was set up last, or the recommended place on the forehand side.
    func stand(_ lens: CameraLens) -> CourtGuide.Stand {
        phoneSpot.map { .init(spot: $0, lens: lens) } ?? .init(.corner, .forehand(of: racketHand), lens)
    }
}
