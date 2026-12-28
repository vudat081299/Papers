import Foundation
import TennisCore

/// Where the phone should stand for each lens, and what follows from it: the lines to match, and how tall a player should look.
enum CourtGuide {
    enum Corner: String, CaseIterable, Sendable {
        case left, right

        var title: String { self == .left ? "Góc trái" : "Góc phải" }
        static func forehand(of hand: Hand) -> Corner { hand == .right ? .right : .left }
    }

    /// The recommended place, behind the left corner; the right one mirrors it.
    static func camera(_ lens: CameraLens) -> CourtCamera {
        switch lens {
        case .ultraWide: return CourtCamera(distance: 6, aim: Point2(x: 9, y: 5.5), lens: lens)
        case .wide: return CourtCamera(distance: wideDistance, aim: wideAim, lens: lens)
        }
    }

    /// Metres to say out loud.
    static func distance(_ lens: CameraLens) -> Int { Int(camera(lens).distance) }

    /// Turned further into the court than at 0.5×, so that the narrow picture still holds the baseline from end to end.
    private static let wideAim = Point2(x: 2, y: 5.5)

    /// First whole metre from which 1× sees all four corners and the two metres behind the baseline, where most strokes are hit.
    private static let wideDistance: Double = {
        let needed = [0, Court.width].flatMap { side in [-2, 0, Court.length].map { Point2(x: $0, y: side) } }
        return stride(from: 4.0, through: 20, by: 1).first { distance in
            let camera = CourtCamera(distance: distance, aim: wideAim, lens: .wide)
            return needed.allSatisfy(camera.sees)
        } ?? 20
    }()

    /// How tall a small adult in the middle of the near baseline looks from the recommended place. Smaller means standing further away.
    static func leastShare(_ lens: CameraLens) -> Double { camera(lens).share(of: 1.5, at: Point2(x: 0, y: Court.width / 2)) }

    private static let outline: [(Point2, Point2)] = {
        let (length, width) = (Court.length, Court.width)
        return [(Point2(x: 0, y: 0), Point2(x: 0, y: width)), (Point2(x: 0, y: 0), Point2(x: length, y: 0)),
                (Point2(x: 0, y: width), Point2(x: length, y: width)), (Point2(x: length, y: 0), Point2(x: length, y: width)),
                (Point2(x: length / 2, y: 0), Point2(x: length / 2, y: width))]
    }()

    /// Line ends in 0…1 image units. Only what a player lines up: beyond the net the lines lie too close together to tell apart.
    static func lines(corner: Corner, lens: CameraLens) -> [(Point2, Point2)] {
        let camera = camera(lens)
        func place(_ point: Point2) -> Point2? {
            guard corner == .right else { return camera.image(of: point) }
            return camera.image(of: Point2(x: point.x, y: Court.width - point.y)).map { Point2(x: 1 - $0.x, y: $0.y) }
        }
        return outline.compactMap { line in
            guard let from = place(line.0), let to = place(line.1) else { return nil }
            return (from, to)
        }
    }
}
