import Foundation

/// When the camera's picture is compared with the one from when the phone was put in place, and what follows from it. Times are on the clock of
/// the film. Pictures cost battery, so they are rare; between them the phone only feels whether it stands still.
struct MoveJudge: Equatable, Sendable {
    enum Finding: Equatable, Sendable {
        case still
        /// `from`: since when the old place is no longer certain. `settled`: since when the phone stands still in the new one.
        case moved(from: Double, settled: Double)
        /// Sun and shadows of two hours can make two pictures too different.
        case unsure
    }

    // All of them assumed, not measured.
    /// Without any doubt.
    static let everyS = 300.0
    /// Two of three pictures decide, so far apart that a player who runs past spoils one of them only.
    static let betweenS = 2.0
    /// Wind shakes a tripod again and again: every doubt that proves wrong doubles the time to the next look.
    static let restS = 60.0
    /// A phone that never comes to rest is looked at all the same.
    static let patienceS = 30.0
    /// Gravity alone says so, even when the pictures cannot be compared: the phone fell over, for instance.
    static let clearTilt = 1.0

    private struct Look: Equatable, Sendable {
        let verdict: CameraShift.Verdict
        let time: Double
    }

    /// Up to here the phone certainly stood where it was put.
    private(set) var goodAt: Double
    /// Since when it may stand elsewhere.
    private(set) var doubt: Double?
    private var looks: [Look] = []
    private var lookedAt: Double
    private var mustLook = true
    private var restsUntil = -Double.infinity
    private var rest = Self.restS
    private(set) var isAway = false
    private var backAt: Double

    /// Nothing is compared yet: the first picture that is wanted becomes the one to compare with.
    init(at time: Double) { (goodAt, lookedAt, backAt) = (time, time, time) }

    /// From now on the picture taken at `time` is the one to compare with. `isSure`: it was just taken, so nothing has to be compared at once.
    mutating func begin(at time: Double, isSure: Bool) {
        (goodAt, lookedAt) = (time, time)
        (doubt, looks) = (nil, [])
        mustLook = !isSure
        (restsUntil, rest) = (-.infinity, Self.restS)
    }

    /// The camera is off, and nobody sees what happens to the phone.
    mutating func leave(at time: Double) {
        isAway = true
        looks = []
        doubt = min(doubt ?? time, time)
    }

    mutating func comeBack(at time: Double) {
        guard isAway else { return }
        (isAway, mustLook, backAt) = (false, true, time)
    }

    /// `feel`: `nil` without a motion sensor; then only the pictures tell.
    mutating func wantsPicture(_ feel: CameraStillness?, at now: Double) -> Bool {
        guard !isAway else { return false }
        note(feel)
        let isCalm = now - calmSince(feel) >= CameraStillness.seconds
        let isImpatient = now - max(doubt ?? now, backAt, lookedAt) >= Self.patienceS
        // It moved between two looks, so they are not about the same place.
        if !isImpatient, let first = looks.first, calmSince(feel) > first.time { looks = [] }
        guard isCalm || isImpatient else { return false }
        if let last = looks.last { return now - last.time >= Self.betweenS }
        if mustLook || (feel?.tilt ?? 0) >= CameraStillness.degrees { return true }
        return now - lookedAt >= Self.everyS || (doubt != nil && now >= restsUntil)
    }

    /// `nil`: another picture has to decide.
    mutating func take(_ verdict: CameraShift.Verdict, at time: Double, _ feel: CameraStillness?) -> Finding? {
        note(feel)
        return take(verdict, at: time, calmSince: calmSince(feel), tilt: feel?.tilt ?? 0)
    }

    /// Two pictures of the film from right before the Stop, when nobody had touched the phone yet; what is felt now is the hand on it.
    mutating func end(_ last: [(verdict: CameraShift.Verdict, time: Double)]) -> Finding? {
        looks = []
        guard let first = last.first else { return nil }
        let later = doubt.flatMap { $0 > first.time ? $0 : nil }
        if later != nil { doubt = nil }
        var finding: Finding?
        for look in last { finding = take(look.verdict, at: look.time, calmSince: backAt, tilt: 0) }
        doubt = doubt ?? later
        return finding
    }

    /// The player marks the lines anew on the picture of `time`. Returns since when the old place was uncertain.
    mutating func mark(at time: Double, _ feel: CameraStillness?) -> Double {
        note(feel)
        let from = min(doubt ?? goodAt, time)
        begin(at: time, isSure: false)
        return from
    }

    private mutating func note(_ feel: CameraStillness?) {
        if let first = feel?.firstMotion { doubt = min(doubt ?? first, first) }
    }

    private func calmSince(_ feel: CameraStillness?) -> Double { max(feel?.lastMotion ?? backAt, backAt) }

    private mutating func take(_ verdict: CameraShift.Verdict, at time: Double, calmSince: Double, tilt: Double) -> Finding? {
        looks.append(Look(verdict: verdict, time: time))
        let votes = Dictionary(grouping: looks, by: \.verdict).mapValues(\.count)
        guard looks.count == 3 || votes[verdict] == 2 else { return nil }
        let first = looks[0].time
        (looks, lookedAt, mustLook) = ([], time, false)
        if doubt != nil {
            restsUntil = time + rest
            rest = min(Self.everyS, rest * 2)
        }
        if votes[.still] == 2 {
            (goodAt, doubt) = (time, nil)
            return .still
        }
        guard votes[.moved] == 2 || tilt >= Self.clearTilt else { return .unsure }
        // Without a doubt nobody felt it, and it stood still at the first of these pictures at the latest.
        let settled = doubt.map { min(first, max($0, calmSince)) } ?? first
        let from = min(doubt ?? goodAt, settled)
        begin(at: time, isSure: true)
        return .moved(from: from, settled: settled)
    }
}
