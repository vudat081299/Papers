import Foundation

/// Constant-velocity Kalman filter for one axis. The two axes of the court do not interact, so the
/// four-state filter splits into two of these with the same covariance.
struct AxisState {
    var position: Double
    var velocity: Double
}

struct KalmanState {
    var x: AxisState
    var y: AxisState
    /// Covariance shared by both axes: position, cross term, velocity.
    var pp: Double
    var pv: Double
    var vv: Double

    init(at point: Point2) {
        x = AxisState(position: point.x, velocity: 0)
        y = AxisState(position: point.y, velocity: 0)
        pp = TennisConfig.trackNoiseM * TennisConfig.trackNoiseM
        pv = 0
        vv = TennisConfig.trackInitialSpeed * TennisConfig.trackInitialSpeed
    }

    var point: Point2 { Point2(x: x.position, y: y.position) }

    func predicted(after dt: Double) -> KalmanState {
        let q = TennisConfig.trackAccel * TennisConfig.trackAccel
        var next = self
        next.x.position += dt * x.velocity
        next.y.position += dt * y.velocity
        next.pp = pp + 2 * dt * pv + dt * dt * vv + q * dt * dt * dt * dt / 4
        next.pv = pv + dt * vv + q * dt * dt * dt / 2
        next.vv = vv + q * dt * dt
        return next
    }

    func updated(with measured: Point2) -> KalmanState {
        let r = TennisConfig.trackNoiseM * TennisConfig.trackNoiseM
        let k0 = pp / (pp + r)
        let k1 = pv / (pp + r)
        var next = self
        let dx = measured.x - x.position
        let dy = measured.y - y.position
        next.x = AxisState(position: x.position + k0 * dx, velocity: x.velocity + k1 * dx)
        next.y = AxisState(position: y.position + k0 * dy, velocity: y.velocity + k1 * dy)
        next.pp = (1 - k0) * pp
        next.pv = (1 - k0) * pv
        next.vv = vv - k1 * pv
        return next
    }
}

/// Follows one player among others. Lost at first: `reset(to:t:among:)` says who to follow, and is needed again once `isLost`.
public struct PlayerTracker: Sendable {
    private struct Track: Sendable {
        var state: KalmanState
        /// Where and when this person was last seen; `state` is of the same moment.
        var point: Point2
        var seen: Double
        /// Surely somebody else: seen on one frame together with the player, or where the player could not have been.
        var isProven: Bool

        init(at point: Point2, t: Double, isProven: Bool = false) {
            (state, self.point, seen, self.isProven) = (KalmanState(at: point), point, t, isProven)
        }

        /// 0 on the predicted spot, 1 at the edge of where this person can be by now; `nil` beyond it.
        func misfit(_ point: Point2, at t: Double) -> Double? {
            let gate = TennisConfig.trackGateBase + TennisConfig.trackGateSpeed * min(t - seen, TennisConfig.trackLostSeconds)
            let share = point.distance(to: state.predicted(after: max(0, t - seen)).point) / gate
            return share <= 1 ? share * share : nil
        }

        /// Near enough to be mistaken for this person before the track is lost.
        func couldReach(_ other: Point2) -> Bool {
            other.distance(to: point) <= TennisConfig.trackGateBase + TennisConfig.trackGateSpeed * TennisConfig.trackLostSeconds
        }

        mutating func see(_ point: Point2, at t: Double) {
            state = state.predicted(after: max(0, t - seen)).updated(with: point)
            (self.point, seen) = (point, t)
        }
    }

    /// While the tracks wait.
    private struct Doubt: Sendable {
        /// How many people there are to be told apart, the player included.
        var crowd = 0
        /// Everybody on the last frame, and the one who was more likely the player.
        var guess: (t: Double, point: Point2, people: [Point2])?
    }

    private var own: Track?
    /// People who are not the player. Also followed while the player is lost, so that the one who comes back stands out.
    private var others: [Track] = []
    private var now = 0.0
    public private(set) var isLost = true
    /// In the last update, somebody could as well have been taken for somebody else. The tracks then wait where they are:
    /// mostly the next frames tell the people apart again.
    public private(set) var isDoubtful = false
    /// The doubt lasted too long: whoever is followed from the last update on may be somebody else.
    public private(set) var isMixedUp = false
    private var doubt: Doubt?
    /// Somebody else is around, even when nobody is in view.
    public var hasCompany = false

    public init() {}

    /// `people`: everybody seen at `t`. Those the tracker already knew stay known.
    public mutating func reset(to point: Point2, t: Double, among people: [Point2] = []) {
        own = Track(at: point, t: t)
        others.removeAll { $0.point == point }
        others += people.filter { person in person != point && !others.contains { $0.point == person } }.map { Track(at: $0, t: t) }
        proveOthers()
        now = t
        doubt = nil
        (isLost, isDoubtful, isMixedUp) = (false, false, false)
    }

    /// The others who were recognised in the last update.
    public var bystanders: [Point2] { others.filter { $0.seen == now && $0.isProven }.map(\.point) }

    private mutating func proveOthers() {
        for index in others.indices where others[index].seen == now { others[index].isProven = true }
    }

    /// Metres between the player and the nearest other person seen lately.
    public var clearance: Double {
        guard let own else { return .infinity }
        return others.map { $0.state.point.distance(to: own.state.point) }.min() ?? .infinity
    }

    /// The candidate that belongs to the player, unsmoothed, or `nil` when none is near enough.
    /// Calls must come in time order.
    public mutating func update(t: Double, candidates: [Point2]) -> Point2? {
        now = t
        isMixedUp = false
        if let own, t - own.seen > TennisConfig.trackLostSeconds { giveUp() }
        others.removeAll { t - $0.seen > TennisConfig.trackOthersSeconds }
        let people = (own.map { [$0] } ?? []) + others
        let misfits = people.map { person in candidates.map { person.misfit($0, at: t) } }
        let taken = Self.assign(misfits, count: candidates.count)
        // Once in doubt, only a frame with everybody on it settles it: whoever is missing may be the player.
        let around = own.map { own in candidates.filter(own.couldReach).count } ?? 0
        isDoubtful = isDoubtful(misfits, taken) || around < doubt?.crowd ?? 0
        if isDoubtful, let own {
            var waiting = doubt ?? Doubt()
            waiting.crowd = max(waiting.crowd, around, 1 + others.filter { own.couldReach($0.point) }.count)
            if let mine = taken[0] { waiting.guess = (t, candidates[mine], candidates) }
            doubt = waiting
            return taken[0].map { candidates[$0] }
        }
        let first = people.count - others.count
        for index in others.indices {
            guard let candidate = taken[first + index], let misfit = misfits[first + index][candidate] else { continue }
            others[index].see(candidates[candidate], at: t)
            // This far from where they were heading it may be the player coming back.
            if own == nil, misfit > TennisConfig.trackDoubt { others[index].isProven = false }
        }
        // While the player is lost, a stranger may be the player.
        guard own != nil else { return nil }
        for index in candidates.indices where !taken.contains(index) {
            // Out of the player's reach, so surely somebody else.
            others.append(Track(at: candidates[index], t: t, isProven: misfits[0][index] == nil))
        }
        guard let mine = taken[0] else { return nil }
        own?.see(candidates[mine], at: t)
        doubt = nil
        proveOthers()
        return candidates[mine]
    }

    /// The player was not recognised for too long. After a doubt the more likely one is followed on.
    private mutating func giveUp() {
        if doubt != nil {
            isMixedUp = true
            for index in others.indices { others[index].isProven = false }
        }
        guard let guess = doubt?.guess else { return (isLost, own, doubt) = (true, nil, nil) }
        doubt = nil
        own = Track(at: guess.point, t: guess.t)
        others = guess.people.filter { $0 != guess.point }.map { Track(at: $0, t: guess.t) }
        if now - guess.t > TennisConfig.trackLostSeconds { giveUp() }
    }

    /// The candidate of each person, best fits first.
    private static func assign(_ misfits: [[Double?]], count: Int) -> [Int?] {
        let pairs = misfits.enumerated().flatMap { person, row in
            row.enumerated().compactMap { candidate, misfit in misfit.map { (misfit: $0, person: person, candidate: candidate) } }
        }
        var result = [Int?](repeating: nil, count: misfits.count)
        for pair in pairs.sorted(by: { ($0.misfit, $0.person, $0.candidate) < ($1.misfit, $1.person, $1.candidate) })
        where result[pair.person] == nil && !result.contains(pair.candidate) { result[pair.person] = pair.candidate }
        return result
    }

    /// Whether another reading of the same candidates fits nearly as well: the player is somebody else or, while the player
    /// is lost, any of the others is.
    private func isDoubtful(_ misfits: [[Double?]], _ taken: [Int?]) -> Bool {
        let strangers = (misfits.first?.indices ?? 0..<0).filter { !taken.contains($0) }
        let margin = own == nil || doubt != nil ? TennisConfig.trackDoubtAfterGap : TennisConfig.trackDoubt
        func isClose(_ other: Double?, _ chosen: Double) -> Bool { other.map { $0 - chosen < margin } ?? false }
        /// `a` and `b` trade candidates; one of them may have none.
        func couldSwap(_ a: Int, _ b: Int) -> Bool {
            switch (taken[a], taken[b]) {
            case (let x?, let y?):
                guard let ay = misfits[a][y], let bx = misfits[b][x], let ax = misfits[a][x], let by = misfits[b][y] else { return false }
                return isClose(ay + bx, ax + by)
            case (let x?, nil): return misfits[a][x].map { isClose(misfits[b][x], $0) } ?? false
            case (nil, let y?): return misfits[b][y].map { isClose(misfits[a][y], $0) } ?? false
            case (nil, nil): return false
            }
        }
        return (own == nil ? misfits.indices : 0..<1).contains { person in
            if let mine = taken[person], let fit = misfits[person][mine] {
                if strangers.contains(where: { isClose(misfits[person][$0], fit) }) { return true }
                // Nobody expected so far from where the player was heading: more likely whoever else is around.
                if hasCompany, own != nil, isClose(1, fit) { return true }
            }
            return misfits.indices.contains { $0 != person && couldSwap(person, $0) }
        }
    }
}

extension KalmanState: Sendable {}
extension AxisState: Sendable {}

public enum TrackSmoother {
    /// The sightings of `positions.json` in time order, smoothed. `t` is on the video clock.
    public static func track(_ positions: [PositionRecord]) -> (t: [Double], points: [Point2]) {
        let seen = positions.compactMap { record in record.point.map { (t: record.tVideo, point: $0) } }.sorted { $0.t < $1.t }
        let t = seen.map(\.t)
        return (t, smooth(t: t, points: seen.map(\.point)))
    }

    /// Rauch–Tung–Striebel smoothing. `t` must increase. A break longer than one second starts a new track,
    /// so nothing is carried across a stretch where the player was lost.
    public static func smooth(t: [Double], points: [Point2]) -> [Point2] {
        precondition(t.count == points.count, "t and points must have the same length")
        var result: [Point2] = []
        result.reserveCapacity(points.count)
        for range in segments(t) { result += smoothSegment(t: t[range], points: points[range]) }
        return result
    }

    /// Metres per second over the half second before `at`; `nil` when the track does not cover it.
    /// `points` are already smoothed.
    public static func runSpeed(at time: Double, t: [Double], points: [Point2]) -> Double? {
        let window = TennisConfig.speedSpan
        guard let now = position(at: time, t: t, points: points),
              let before = position(at: time - window, t: t, points: points) else { return nil }
        return now.distance(to: before) / window
    }

    public static func movement(_ mps: Double) -> Movement {
        if mps < TennisConfig.standingBelow { return .standing }
        return mps >= TennisConfig.runningFrom ? .running : .between
    }

    /// Linear interpolation; `nil` outside the track or inside a break longer than one second.
    public static func position(at time: Double, t: [Double], points: [Point2]) -> Point2? {
        guard let first = t.first, let last = t.last, time >= first, time <= last else { return nil }
        var low = 0
        var high = t.count - 1
        while low < high {
            let middle = (low + high + 1) / 2
            if t[middle] <= time { low = middle } else { high = middle - 1 }
        }
        guard t[low] < time, low + 1 < t.count else { return points[low] }
        let span = t[low + 1] - t[low]
        guard span <= TennisConfig.trackLostSeconds else { return nil }
        let weight = (time - t[low]) / span
        let (a, b) = (points[low], points[low + 1])
        return Point2(x: a.x + weight * (b.x - a.x), y: a.y + weight * (b.y - a.y))
    }

    private static func segments(_ t: [Double]) -> [Range<Int>] {
        guard !t.isEmpty else { return [] }
        var result: [Range<Int>] = []
        var start = 0
        for i in 1..<max(1, t.count) where t[i] - t[i - 1] > TennisConfig.trackLostSeconds {
            result.append(start..<i)
            start = i
        }
        result.append(start..<t.count)
        return result
    }

    private static func smoothSegment(t: ArraySlice<Double>, points: ArraySlice<Point2>) -> [Point2] {
        let t = Array(t)
        let points = Array(points)
        var filtered = [KalmanState(at: points[0])]
        var predictions = [filtered[0]]
        for i in 1..<max(1, points.count) {
            let prediction = filtered[i - 1].predicted(after: t[i] - t[i - 1])
            predictions.append(prediction)
            filtered.append(prediction.updated(with: points[i]))
        }
        var smoothed = filtered
        for i in stride(from: points.count - 2, through: 0, by: -1) {
            let f = filtered[i]
            let p = predictions[i + 1]
            let dt = t[i + 1] - t[i]
            // Gain C = P Fᵀ (predicted P)⁻¹, written out for two states.
            let a = f.pp + dt * f.pv
            let b = f.pv
            let c = f.pv + dt * f.vv
            let d = f.vv
            let determinant = p.pp * p.vv - p.pv * p.pv
            guard determinant > 0 else { continue }
            let g00 = (a * p.vv - b * p.pv) / determinant
            let g01 = (b * p.pp - a * p.pv) / determinant
            let g10 = (c * p.vv - d * p.pv) / determinant
            let g11 = (d * p.pp - c * p.pv) / determinant
            func back(_ own: AxisState, _ predicted: AxisState, _ next: AxisState) -> AxisState {
                let dp = next.position - predicted.position
                let dv = next.velocity - predicted.velocity
                return AxisState(position: own.position + g00 * dp + g01 * dv,
                                 velocity: own.velocity + g10 * dp + g11 * dv)
            }
            smoothed[i].x = back(f.x, p.x, smoothed[i + 1].x)
            smoothed[i].y = back(f.y, p.y, smoothed[i + 1].y)
        }
        return smoothed.map(\.point)
    }
}

public enum FrameSampler {
    /// Levels 1 and 2, in time order, each instant once with its highest level. Level 3 depends on what the tracker
    /// finds, so the caller adds those frames with `retry(after:duration:)`.
    public static func plan(duration: Double, strokes: [Double]) -> [(time: Double, level: Int)] {
        guard duration >= 0, duration.isFinite else { return [] }
        // Everything sits on one 1/30 s grid, so overlapping strokes and the slow pass share frames.
        let rate = TennisConfig.framesStrokeFPS
        let step = Int((rate / TennisConfig.framesBaseFPS).rounded())
        // The frame at `duration` itself does not exist.
        let end = Int((duration * rate - 1e-9).rounded(.up)) - 1
        var levels: [Int: Int] = [:]
        for index in stride(from: 0, through: end, by: step) { levels[index] = 1 }
        for stroke in strokes where stroke.isFinite {
            let from = max(0, Int(((stroke - TennisConfig.framesStrokeHalf) * rate - 1e-9).rounded(.up)))
            let to = min(end, Int(((stroke + TennisConfig.framesStrokeHalf) * rate + 1e-9).rounded(.down)))
            for index in from..<max(from, to + 1) { levels[index] = 2 }
        }
        return levels.sorted { $0.key < $1.key }.map { (time: Double($0.key) / rate, level: $0.value) }
    }

    /// Level 3: ten frames a second for one second after the player was last seen.
    public static func retry(after time: Double, duration: Double) -> [(time: Double, level: Int)] {
        guard time.isFinite else { return [] }
        let count = Int((TennisConfig.framesLostFPS * TennisConfig.framesLostSeconds).rounded())
        return (1...count).map { time + Double($0) / TennisConfig.framesLostFPS }
            .filter { $0 < duration }
            .map { (time: $0, level: 3) }
    }
}
