import Foundation

/// Strokes that go the same way (SPEC section 7, "Nhóm cú"): the same steps as `groups.py` and `pages/js/tennis-dashboard-groups.js`.
/// Two groups are only told apart where the strokes thin out between them. The sessions are read by date and an old group keeps
/// its letter, so a new session does not rename what the player already knows.
public struct StrokeGroups: Equatable, Sendable {
    public enum State: String, Codable, Sendable {
        case split
        /// Signs of more than one way, but not clearly apart.
        case unsure
        case one
        /// Too few strokes to say how many ways there are.
        case few
    }

    public let state: State
    /// The group of every stroke; `nil` for one like no group.
    public let letters: [String?]

    /// `wrists`: the packed paths of one hand and one kind that have a jolt, by date. `ends`: how many of them there are up to the end of each session.
    /// `nil` without a stroke, or with a path that this version cannot read.
    public init?(wrists: [String], ends: [Int]) {
        let shapes = wrists.compactMap { WristPath(packed: $0).map(Self.shape) }
        guard !shapes.isEmpty, shapes.count == wrists.count else { return nil }
        let (state, groups) = Self.learn(shapes, ends: ends)
        self.state = state
        letters = shapes.map { shape in
            let (index, away) = Self.nearest(shape, groups.map(\.center))
            return away <= TennisConfig.groupOdd * groups[index].usual ? groups[index].letter : nil
        }
    }

    // MARK: Shapes

    typealias Shape = [Double]

    /// The steps of 0.04 s on the way in and just after. Steps, not places: the error of a place adds up with time.
    static func shape(_ path: WristPath) -> Shape {
        func point(_ seconds: Double) -> Int { Int((seconds / TennisConfig.webWristStepS).rounded()) }
        let hop = point(TennisConfig.groupHopS), center = WristPath.center
        return stride(from: center + point(TennisConfig.groupFromS), to: center + point(TennisConfig.groupToS), by: hop).flatMap { at -> [Double] in
            let step = (path.points[at + hop] - path.points[at]) * (at < center ? 1 : TennisConfig.groupAfter)
            return [step.x, step.y, step.z]
        }
    }

    private struct Group {
        let letter: String
        var center: Shape
        /// Which strokes.
        var own: [Int] = []
        /// The median distance of a stroke of the group from its center.
        var usual = 0.0
    }

    // MARK: Learning

    private static func learn(_ shapes: [Shape], ends: [Int]) -> (State, [Group]) {
        var named = 0
        func next() -> String {
            defer { named += 1 }
            return String(UnicodeScalar(UInt8(65 + named % 26)))
        }
        var groups: [Group] = []
        var seen = 0
        for end in ends where end >= TennisConfig.groupMin && Double(end) >= Double(seen) * TennisConfig.groupAgain {
            groups = look(Array(shapes.prefix(end)), groups, next: next)
            seen = end
        }
        if groups.isEmpty { groups = [Group(letter: next(), center: middle(shapes, Array(shapes.indices)))] }
        for index in groups.indices { groups[index].own = [] }
        var away = [[Double]](repeating: [], count: groups.count)
        for (stroke, shape) in shapes.enumerated() {
            let found = nearest(shape, groups.map(\.center))
            groups[found.index].own.append(stroke)
            away[found.index].append(found.away)
        }
        for index in groups.indices where !away[index].isEmpty { groups[index].usual = Stats.quantile(away[index], 0.5) }
        groups.removeAll { $0.own.isEmpty }
        if groups.count > 1 {
            let isClear = groups.indices.allSatisfy { i in (0..<i).allSatisfy { apart(shapes, groups[i].own, groups[$0].own) < TennisConfig.groupSplit } }
            return (isClear ? .split : .unsure, groups)
        }
        if shapes.count < TennisConfig.groupEnough { return (.few, groups) }
        let everything = Array(shapes.indices)
        let thin = axes(shapes, everything).map { valley(along(shapes, everything, $0), least: least(shapes.count)).ratio }.min() ?? 1
        return (thin < TennisConfig.groupHint ? .unsure : .one, groups)
    }

    /// The old groups take in the new strokes, two that no longer lie apart become one, then each is tried for a split.
    private static func look(_ shapes: [Shape], _ old: [Group], next: () -> String) -> [Group] {
        var groups = share(shapes, old.isEmpty ? [Group(letter: next(), center: middle(shapes, Array(shapes.indices)))] : old)
        for i in stride(from: groups.count - 1, to: 0, by: -1) {
            let isThin = groups[i].own.count < TennisConfig.groupLeast
            let target = isThin ? nearest(groups[i].center, groups[..<i].map(\.center)).index
                : (0..<i).first { apart(shapes, groups[i].own, groups[$0].own) > TennisConfig.groupKeep }
            guard let target else { continue }
            groups[target].own += groups[i].own
            groups[target].center = middle(shapes, groups[target].own)
            groups.remove(at: i)
        }
        let smallest = least(shapes.count)
        while groups.count < TennisConfig.groupMost,
              let (index, big, small) = groups.indices.lazy.compactMap({ i in cut(shapes, groups[i].own, least: smallest).map { (i, $0.big, $0.small) } }).first {
            groups[index].own = big
            groups[index].center = middle(shapes, big)
            groups.append(Group(letter: next(), center: middle(shapes, small), own: small))
        }
        for _ in 0..<3 { groups = share(shapes, groups) }
        return groups
    }

    private static func share(_ shapes: [Shape], _ groups: [Group]) -> [Group] {
        var groups = groups
        let centers = groups.map(\.center)
        for index in groups.indices { groups[index].own = [] }
        for (stroke, shape) in shapes.enumerated() { groups[nearest(shape, centers).index].own.append(stroke) }
        groups.removeAll { $0.own.isEmpty }
        for index in groups.indices { groups[index].center = middle(shapes, groups[index].own) }
        return groups
    }

    private static func least(_ count: Int) -> Int { max(TennisConfig.groupSmall, Int((TennisConfig.groupShare * Double(count)).rounded(.up))) }

    /// The two sides of the thinnest place; `nil` when nowhere is thin enough.
    private static func cut(_ shapes: [Shape], _ own: [Int], least: Int) -> (big: [Int], small: [Int])? {
        guard own.count >= 2 * least else { return nil }
        var best = TennisConfig.groupSplit
        var side: [Bool]?
        for axis in axes(shapes, own) {
            let values = along(shapes, own, axis), found = valley(values, least: least)
            if found.ratio < best { (best, side) = (found.ratio, values.map { $0 > found.at }) }
        }
        guard var side else { return nil }
        func part(_ isAbove: Bool) -> [Int] { zip(own, side).filter { $0.1 == isAbove }.map(\.0) }
        for _ in 0..<10 {
            let values = along(shapes, own, minus(middle(shapes, part(true)), middle(shapes, part(false)))), found = valley(values, least: least)
            let new = values.map { $0 > found.at }
            guard found.ratio < TennisConfig.groupSplit, new != side else { break }
            side = new
        }
        let (above, below) = (part(true), part(false))
        return above.count >= below.count ? (above, below) : (below, above)
    }

    /// How thin the strokes are between two groups.
    private static func apart(_ shapes: [Shape], _ a: [Int], _ b: [Int]) -> Double {
        valley(along(shapes, a + b, minus(middle(shapes, a), middle(shapes, b))), least: min(TennisConfig.groupLeast, a.count, b.count)).ratio
    }

    // MARK: Numbers

    /// The thinnest place with `least` values on each side: how many there are against the lower of the two peaks beside it, and where.
    private static func valley(_ values: [Double], least: Int) -> (ratio: Double, at: Double) {
        let sorted = values.sorted(), count = sorted.count, cells = 256
        let mean = sorted.reduce(0, +) / Double(count)
        let deviation = (sorted.reduce(0) { $0 + ($1 - mean) * ($1 - mean) } / Double(count)).squareRoot()
        let wide = (sorted[Int(0.75 * Double(count))] - sorted[Int(0.25 * Double(count))]) / 1.349
        let h = 0.9 * min(deviation, wide > 0 ? wide : .infinity) * pow(Double(count), -0.2)
        guard h > 1e-12 else { return (1, 0) }
        let low = sorted[0] - 3 * h
        let step = (sorted[count - 1] + 3 * h - low) / Double(cells - 1)
        let reach = Int((5 * h / step).rounded(.up))
        var density = [Double](repeating: 0, count: cells)
        for value in sorted {
            let middle = Int(((value - low) / step + 0.5).rounded(.down))
            for cell in max(0, middle - reach)...min(cells - 1, middle + reach) {
                let u = (value - low - Double(cell) * step) / h
                density[cell] += exp(-0.5 * u * u)
            }
        }
        var left = density, right = density
        for cell in 1..<cells {
            left[cell] = max(left[cell], left[cell - 1])
            right[cells - 1 - cell] = max(right[cells - 1 - cell], right[cells - cell])
        }
        var best = (ratio: 1.0, at: 0.0)
        var before = 0
        for cell in 1..<(cells - 1) {
            let place = low + Double(cell) * step
            while before < count, sorted[before] < place { before += 1 }
            guard before >= least, count - before >= least else { continue }
            let ratio = density[cell] / min(left[cell], right[cell])
            if ratio < best.ratio { best = (ratio, place) }
        }
        return best
    }

    /// The directions the strokes differ most along, by power iteration from the largest column: the same every time.
    private static func axes(_ shapes: [Shape], _ own: [Int]) -> [Shape] {
        let mean = middle(shapes, own), size = mean.count
        var c = [Shape](repeating: Shape(repeating: 0, count: size), count: size)
        for stroke in own {
            let d = minus(shapes[stroke], mean)
            for a in 0..<size { for b in a..<size { c[a][b] += d[a] * d[b] } }
        }
        for a in 0..<size { for b in 0..<a { c[a][b] = c[b][a] } }
        var found: [Shape] = []
        for _ in 0..<3 {
            var largest = 0
            for a in 1..<size where c[a][a] > c[largest][largest] { largest = a }
            var v = c[largest], length = 0.0
            for _ in 0..<200 {
                var w = c.map { dot($0, v) }
                length = dot(w, w).squareRoot()
                guard length > 1e-12 else { return found }
                for a in 0..<size { w[a] /= length }
                let moved = distance(w, v)
                v = w
                if moved < 1e-14 { break }
            }
            found.append(v)
            for a in 0..<size { for b in 0..<size { c[a][b] -= length * v[a] * v[b] } }
        }
        return found
    }

    private static func along(_ shapes: [Shape], _ own: [Int], _ axis: Shape) -> [Double] { own.map { dot(shapes[$0], axis) } }

    private static func nearest(_ shape: Shape, _ centers: [Shape]) -> (index: Int, away: Double) {
        var best = (index: 0, away: Double.infinity)
        for (index, center) in centers.enumerated() {
            let away = distance(shape, center)
            if away < best.away { best = (index, away) }
        }
        return (best.index, best.away.squareRoot())
    }

    private static func middle(_ shapes: [Shape], _ own: [Int]) -> Shape {
        var sum = Shape(repeating: 0, count: shapes.first?.count ?? 0)
        for stroke in own { for a in sum.indices { sum[a] += shapes[stroke][a] } }
        return sum.map { $0 / Double(own.count) }
    }

    private static func minus(_ a: Shape, _ b: Shape) -> Shape { zip(a, b).map { $0 - $1 } }

    private static func dot(_ a: Shape, _ b: Shape) -> Double {
        var sum = 0.0
        for index in a.indices { sum += a[index] * b[index] }
        return sum
    }

    /// Squared.
    private static func distance(_ a: Shape, _ b: Shape) -> Double {
        var sum = 0.0
        for index in a.indices { sum += (a[index] - b[index]) * (a[index] - b[index]) }
        return sum
    }
}
