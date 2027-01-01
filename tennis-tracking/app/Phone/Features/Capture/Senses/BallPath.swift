import CoreGraphics
import Foundation
import TennisCore

/// Is what flew through the picture a ball over the court? The limits are guesses, not measured on a court; `FlightTally` tells how they do.
struct BallPath {
    enum Verdict: String, CaseIterable, Sendable {
        case ball, unsure, short, slow, jerky
        /// Bent the other way: gravity pulls a ball down.
        case lifted
        case outside
        /// Too many at once: the phone moved, not the things.
        case shake
    }

    private static let minConfidence: Float = 0.6
    // All in shares of the width of the picture, a second where it is a speed.
    private static let minWay = 0.04
    private static let minSpeed = 0.15
    /// A point may be found so far from where the ball was.
    private static let blur = 0.003
    /// Of the way between its neighbours, sideways.
    private static let maxBend = 0.2
    /// So many that fly alike in one picture are no balls.
    private static let tooMany = 3
    /// The camera films lying down.
    private static let heightOfWidth = 9.0 / 16

    /// Where the court lies, with the air above it; `nil`: everywhere, because some of it is behind the camera.
    private let court: CGRect?

    /// `nil` without lines: then anything may be a ball, and nothing is looked for.
    init?(_ calibration: CalibrationRecord?) {
        guard let record = calibration, let map = Homography(m: record.homography) else { return nil }
        let corners = [0, Court.length].flatMap { x in [0, Court.width].map { Point2(x: x, y: $0) } }
        guard corners.allSatisfy(map.isInFront(court:)) else { court = nil; return }
        let places = corners.map(map.toImage)
        let (left, right) = (places.map(\.x).min() ?? 0, places.map(\.x).max() ?? 0)
        let bottom = places.map(\.y).max() ?? 0
        court = CGRect(x: left / record.imageWidth, y: 0, width: (right - left) / record.imageWidth, height: bottom / record.imageHeight)
    }

    /// Of everything that flies in one picture. `seconds`: how long each has flown.
    func verdicts(_ flights: [(points: [CGPoint], confidence: Float, seconds: Double)]) -> [Verdict] {
        let found = flights.map { verdict($0.points, confidence: $0.confidence, seconds: $0.seconds) }
        guard found.filter({ $0 == .ball }).count >= Self.tooMany else { return found }
        return found.map { $0 == .ball ? .shake : $0 }
    }

    private func verdict(_ points: [CGPoint], confidence: Float, seconds: Double) -> Verdict {
        guard confidence >= Self.minConfidence else { return .unsure }
        let path = points.map { Point2(x: Double($0.x), y: Double($0.y) * Self.heightOfWidth) }
        guard let first = path.first, let last = path.last, case let way = hypot(last.x - first.x, last.y - first.y), way >= Self.minWay else { return .short }
        if way < Self.minSpeed * seconds { return .slow }
        if Self.turnsBack(path) || Self.zigzags(path) { return .jerky }
        if Self.isLifted(path) { return .lifted }
        guard let court else { return .ball }
        return points.filter(court.contains).count * 2 > points.count ? .ball : .outside
    }

    /// A ball may come down again, but sideways it keeps its direction until it is hit.
    private static func turnsBack(_ path: [Point2]) -> Bool {
        let direction = path[path.count - 1].x < path[0].x ? -1.0 : 1.0
        return zip(path, path.dropFirst()).contains { ($1.x - $0.x) * direction < -blur }
    }

    /// Only sideways of the way: along it the steps differ, because pictures are left out.
    private static func zigzags(_ path: [Point2]) -> Bool {
        zip(path, path.dropFirst(2)).enumerated().contains { index, ends in
            let (from, to, between) = (ends.0, ends.1, path[index + 1])
            let way = hypot(to.x - from.x, to.y - from.y)
            guard way > blur else { return false }
            let aside = abs((to.x - from.x) * (between.y - from.y) - (to.y - from.y) * (between.x - from.x)) / way
            return aside > max(blur, maxBend * way)
        }
    }

    /// Below the straight line from its first to its last point. Straight up or down there is no below.
    private static func isLifted(_ path: [Point2]) -> Bool {
        let (first, last) = (path[0], path[path.count - 1])
        guard abs(last.x - first.x) > minWay / 2 else { return false }
        return path.contains { $0.y - (first.y + ($0.x - first.x) / (last.x - first.x) * (last.y - first.y)) > 2 * blur }
    }
}

/// How many flights were taken for balls and why the others were not, for the log: the limits of `BallPath` are set by it.
struct FlightTally: Equatable, Sendable {
    private static let everyS = 30.0

    private var since: Double?
    private var verdicts: [UUID: BallPath.Verdict] = [:]

    /// One flight is told again with every picture while it lasts; once a ball, it stays one.
    mutating func add(_ verdict: BallPath.Verdict, of id: UUID) {
        if verdicts[id] != .ball { verdicts[id] = verdict }
    }

    /// `nil` while the time is not up, or when nothing flew.
    mutating func line(at now: Double) -> String? {
        let begun = since ?? now
        guard now - begun >= Self.everyS || now < begun else {
            since = begun
            return nil
        }
        defer { (since, verdicts) = (now, [:]) }
        guard !verdicts.isEmpty else { return nil }
        let counts = BallPath.Verdict.allCases.compactMap { verdict -> String? in
            let count = verdicts.values.filter { $0 == verdict }.count
            return count == 0 && verdict != .ball ? nil : "\(count) \(verdict.rawValue)"
        }
        return "flights: " + counts.joined(separator: ", ")
    }
}
