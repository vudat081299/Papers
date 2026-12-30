import Foundation
import TennisCore

/// Where the phone should stand for each lens, and what follows from it: the lines to match, and how tall a player should look.
enum CourtGuide {
    enum Corner: String, CaseIterable, Sendable {
        case left, right

        /// As the player sees it, facing the net. `place`: a corner of the court or a post of the net.
        func title(_ place: CameraPlace = .corner) -> String { (place == .corner ? "Góc" : "Cột") + (self == .left ? " trái" : " phải") }
        static func forehand(of hand: Hand) -> Corner { hand == .right ? .right : .left }
    }

    /// Where the phone was said to stand.
    struct Stand: Equatable, Sendable {
        var place = CameraPlace.corner
        var corner = Corner.left
        var lens = CameraLens.wide
    }

    /// The recommended place, behind the left corner; the right one mirrors it.
    static func camera(_ lens: CameraLens) -> CourtCamera {
        switch lens {
        case .ultraWide: return CourtCamera(distance: 6, aim: Point2(x: 9, y: 5.5), lens: lens)
        case .wide: return CourtCamera(distance: wideDistance, aim: wideAim, lens: lens)
        }
    }

    /// Beside the left post, turned to the middle of the player's baseline. Only 1×: at 0.5× the player is half as large, and
    /// where the feet are twice as uncertain.
    static let atNet = CourtCamera(eye: Point2(x: Court.length / 2, y: -0.9), aim: Point2(x: 0, y: 5.6), lens: .wide)

    static func camera(_ place: CameraPlace, _ lens: CameraLens) -> CourtCamera { place == .net ? atNet : camera(lens) }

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
    static func leastShare(_ lens: CameraLens, _ place: CameraPlace = .corner) -> Double { camera(place, lens).share(of: 1.5, at: Point2(x: 0, y: Court.width / 2)) }

    private static let outline: [(Point2, Point2)] = {
        let (length, width) = (Court.length, Court.width)
        return [(Point2(x: 0, y: 0), Point2(x: 0, y: width)), (Point2(x: 0, y: 0), Point2(x: length, y: 0)),
                (Point2(x: 0, y: width), Point2(x: length, y: width)), (Point2(x: length, y: 0), Point2(x: length, y: width)),
                (Point2(x: length / 2, y: 0), Point2(x: length / 2, y: width))]
    }()

    /// From the net the player's baseline and service box are what is in view.
    private static let half: [(Point2, Point2)] = {
        let (service, inset) = (Court.serviceLine, 1.372)
        return [(Point2(x: 0, y: 0), Point2(x: 0, y: Court.width)), (Point2(x: service, y: inset), Point2(x: service, y: Court.width - inset)),
                (Point2(x: 0, y: inset), Point2(x: service, y: inset)), (Point2(x: 0, y: Court.width - inset), Point2(x: service, y: Court.width - inset))]
    }()

    /// Where the picture from there has a point of the court, in 0…1 image units.
    static func image(of point: Point2, _ stand: Stand) -> Point2? {
        let camera = camera(stand.place, stand.lens)
        guard stand.corner == .right else { return camera.image(of: point) }
        return camera.image(of: Point2(x: point.x, y: Court.width - point.y)).map { Point2(x: 1 - $0.x, y: $0.y) }
    }

    /// Line ends in 0…1 image units. Only what a player lines up: beyond the net the lines lie too close together to tell apart.
    static func lines(place: CameraPlace = .corner, corner: Corner, lens: CameraLens) -> [(Point2, Point2)] {
        let stand = Stand(place: place, corner: corner, lens: lens)
        return (place == .corner ? outline : half).compactMap { line in
            guard let from = image(of: line.0, stand), let to = image(of: line.1, stand) else { return nil }
            return (from, to)
        }
    }
}

@MainActor
extension AppSettings {
    /// As the camera was set up last.
    var stand: CourtGuide.Stand {
        CourtGuide.Stand(place: cameraPlace, corner: guideCorner.flatMap(CourtGuide.Corner.init) ?? .forehand(of: racketHand),
                         lens: cameraPlace == .corner && wideLens ? .ultraWide : .wide)
    }
}
