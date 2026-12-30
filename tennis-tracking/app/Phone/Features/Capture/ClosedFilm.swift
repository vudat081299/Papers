import Foundation
import TennisCore

/// A part of the film that is closed already, to be looked at while the camera is paused.
struct ClosedFilm: Identifiable, Equatable, Sendable {
    /// Starts this long before a swing, so that it is seen coming.
    static let leadS = 2.0

    let part: Int
    let url: URL
    /// On the clock of the film.
    let start: Double
    let duration: Double
    /// Movie seconds to jump to. The Watch tells its swings on its own clock, so they are right to about a second.
    let stops: [Double]
    var id: Int { part }

    /// `swings`: on the clock of the film.
    init?(part: Int, in folder: URL, swings: [Double]) {
        let times = VideoParts.times(part, in: folder)
        guard let first = times.first, let last = times.last, last > first else { return nil }
        self.part = part
        url = VideoParts.video(part, in: folder)
        start = first
        duration = last - first
        let film = FilmSpans(frames: times)
        stops = swings.filter { film.contains($0, reach: 1) }.map { max(0, $0 - first - Self.leadS) }.sorted()
    }

    /// In the order they were filmed.
    static func all(in folder: URL, swings: [Double]) -> [ClosedFilm] {
        VideoParts.films(in: folder).compactMap { ClosedFilm(part: $0, in: folder, swings: swings) }.sorted { $0.start < $1.start }
    }

    func stop(after time: Double) -> Double? { stops.first { $0 > time + 0.1 } }
    /// A second tap goes further back instead of to the same place.
    func stop(before time: Double) -> Double? { stops.last { $0 < time - 1 } }
}

/// Every swing the Watch told of, each once, although every status repeats the last ones.
struct SwingLog: Equatable, Sendable {
    /// Two swings are further apart than this.
    private static let sameS = 0.4
    /// More than a status can repeat.
    private static let repeated = 400
    private(set) var times: [Double] = []

    mutating func add(_ new: [Double]) {
        for time in new where !times.suffix(Self.repeated).contains(where: { abs($0 - time) < Self.sameS }) { times.append(time) }
    }
}
