import TennisCore

/// Where most strokes are hit: from 2 m behind the player's baseline to 4 m inside, the whole width.
enum StrikeZone {
    /// A place in every metre, edges included.
    static let ground: [Point2] = (-2...4).flatMap { x in (0...11).map { Point2(x: Double(x), y: Court.width * Double($0) / 11) } }
}
