import Foundation

/// The effort of one session (SPEC section 4, Thể lực). `nil`: nobody measured it, which is not the same as 0.
/// It is counted from the rounded numbers of the export, so that the phone and the web page never disagree.
public struct SessionHealth: Equatable, Sendable {
    public private(set) var playedS: Double?
    public private(set) var energyKcal: Int?
    public private(set) var bpmMax: Int?
    /// Seconds below the first zone, then in zones 1 to 5. `nil` without a heart rate or a highest one to compare it with.
    public private(set) var zonesS: [Double]?
    /// Metres on foot, counted by the Watch.
    public private(set) var watchM: Int?
    /// Metres between places on the film, and the seconds these add up to: only while the player was in the picture.
    public private(set) var videoM: Double?
    public private(set) var videoSeenS: Double?
    private var bpmSum = 0
    private var bpmCount = 0

    public var bpmMean: Double? { bpmCount > 0 ? Double(bpmSum) / Double(bpmCount) : nil }

    /// `heart`: in time order.
    public init(playedS: Double?, energyKcal: Int?, heart: [HeartReading], distanceWatchM: Int?, track: WebTrack?, hrMax: Int?) {
        self.playedS = playedS
        self.energyKcal = energyKcal
        watchM = distanceWatchM
        bpmSum = heart.reduce(0) { $0 + $1.bpm }
        bpmCount = heart.count
        bpmMax = heart.map(\.bpm).max()
        if let hrMax, !heart.isEmpty {
            var seconds = [Double](repeating: 0, count: Self.zoneCount)
            for (reading, next) in zip(heart, heart.dropFirst()) {
                seconds[Self.zone(reading.bpm, max: hrMax)] += min(next.t - reading.t, TennisConfig.heartReachS)
            }
            zonesS = seconds
        }
        if let track {
            var (metres, steps) = (0.0, 0)
            let places = zip(track.x, track.y).map { x, y in x.flatMap { x in y.map { Point2(x: x, y: $0) } } }
            for case let (from?, to?) in zip(places, places.dropFirst()) {
                metres += ((to.x - from.x) * (to.x - from.x) + (to.y - from.y) * (to.y - from.y)).squareRoot()
                steps += 1
            }
            if steps > 0 { (videoM, videoSeenS) = (metres, Double(steps) * track.stepS) }
        }
    }

    // MARK: Several sessions

    /// A session without a number adds nothing to it, so every number says how many sessions it is about.
    public static func total(_ sessions: [SessionHealth]) -> HealthTotal {
        var all = SessionHealth(playedS: nil, energyKcal: nil, heart: [], distanceWatchM: nil, track: nil, hrMax: nil)
        func sum<T: AdditiveArithmetic>(_ path: KeyPath<SessionHealth, T?>) -> T? {
            let known = sessions.compactMap { $0[keyPath: path] }
            return known.isEmpty ? nil : known.reduce(.zero, +)
        }
        func count<T>(_ path: KeyPath<SessionHealth, T?>) -> Int { sessions.filter { $0[keyPath: path] != nil }.count }
        all.playedS = sum(\.playedS)
        all.energyKcal = sum(\.energyKcal)
        all.watchM = sum(\.watchM)
        all.videoM = sum(\.videoM)
        all.videoSeenS = sum(\.videoSeenS)
        all.bpmMax = sessions.compactMap(\.bpmMax).max()
        all.bpmSum = sessions.reduce(0) { $0 + $1.bpmSum }
        all.bpmCount = sessions.reduce(0) { $0 + $1.bpmCount }
        let zones = sessions.compactMap(\.zonesS)
        if !zones.isEmpty { all.zonesS = (0..<zoneCount).map { zone in zones.reduce(0) { $0 + $1[zone] } } }
        return HealthTotal(numbers: all, sessions: sessions.count, played: count(\.playedS), energy: count(\.energyKcal), heart: count(\.bpmMax),
                           zones: count(\.zonesS), watch: count(\.watchM), video: count(\.videoM))
    }

    // MARK: Zones

    /// Below the first zone, and the five zones.
    public static let zoneCount = 6

    /// 1…5 from 50, 60, 70, 80 and 90 % of the highest heart rate on; 0 below.
    public static func zone(_ bpm: Int, max highest: Int) -> Int { min(5, Swift.max(0, 10 * bpm / highest - 4)) }

    public static let hrMaxRange = 120...230
    /// Highest heart rate minus age.
    static let hrMaxBase = 220

    /// The player's own number, else one from the year of birth; `nil` with neither, or with one that no person has.
    public static func hrMax(own: Int?, birthYear: Int?, year: Int) -> Int? {
        if let own, hrMaxRange.contains(own) { return own }
        // The range first: a year typed by hand can be any number.
        guard let birthYear, (0...year).contains(birthYear) else { return nil }
        let guess = hrMaxBase - (year - birthYear)
        return hrMaxRange.contains(guess) ? guess : nil
    }
}

/// Several sessions together, and how many of them had each number.
public struct HealthTotal: Equatable, Sendable {
    public let numbers: SessionHealth
    public let sessions: Int
    public let played: Int
    public let energy: Int
    public let heart: Int
    public let zones: Int
    public let watch: Int
    public let video: Int
}
