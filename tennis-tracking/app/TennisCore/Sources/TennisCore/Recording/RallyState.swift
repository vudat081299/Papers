/// Something that tells of a ball in play.
public struct BallSign: Equatable, Sendable {
    public enum Source: String, CaseIterable, Sendable { case sound, picture, watch }

    public var t: Double
    public var source: Source
    /// `false`: loud enough, but perhaps not a ball.
    public var isSure: Bool

    public init(t: Double, source: Source, isSure: Bool = true) { self.t = t; self.source = source; self.isSure = isSure }
}

/// Puts the signs of a ball together to plays, by the rule of SPEC section 4, Quay tiết kiệm. The screen asks for this moment, the film for one that is past.
public struct RallyState: Equatable, Sendable {
    /// The same sign told again: the Watch repeats its last swings in every message.
    static let sameSignS = 0.2
    /// Two hits heard one after the other are further apart than this.
    static let nextHitS = 0.4
    /// The clocks of the two devices differ by up to a second, so signs of different kinds this close may be one hit.
    static let clockS = 1.0

    private let endS: Double
    private let minSigns: Int
    private let marginS: Double
    private let keepsUnsure: Bool
    private let sources: [BallSign.Source]
    /// In time order.
    public private(set) var signs: [BallSign] = []

    public init(_ options: CaptureOptions) {
        endS = options.playEndS
        minSigns = options.minSigns
        marginS = options.marginS
        keepsUnsure = options.keepsUnsureSounds
        sources = BallSign.Source.allCases.filter(options.uses)
    }

    /// In any order. `false` for a sign that is known already, or of a kind that is switched off.
    @discardableResult
    public mutating func add(_ sign: BallSign) -> Bool {
        guard sources.contains(sign.source), !signs.contains(where: { $0.source == sign.source && abs($0.t - sign.t) < Self.sameSignS }) else { return false }
        signs.insert(sign, at: signs.partitioningIndex { $0.t > sign.t })
        return true
    }

    public mutating func forget(before time: Double) { signs.removeAll { $0.t < time } }

    /// What tells of the play that is on at `now`, as far as is known by now. Empty: none is.
    public func playing(at now: Double) -> [BallSign.Source] {
        guard let play = plays.last(where: { $0.lowerBound <= now && now <= $0.upperBound + endS }) else { return [] }
        return BallSign.Source.allCases.filter { source in signs.contains { $0.source == source && $0.isSure && play.contains($0.t) } }
    }

    /// Whether the film needs all its pictures in `range`.
    public func needs(_ range: ClosedRange<Double>) -> Bool {
        let unsure = keepsUnsure ? signs.filter { !$0.isSure }.map { $0.t...$0.t } : []
        return (plays + unsure).contains { $0.lowerBound - marginS <= range.upperBound && range.lowerBound <= $0.upperBound + marginS }
    }

    /// From the first to the last sign of each play.
    private var plays: [ClosedRange<Double>] {
        var rows: [[BallSign]] = []
        for sign in signs where sign.isSure {
            if let last = rows.last?.last, sign.t - last.t <= endS { rows[rows.count - 1].append(sign) } else { rows.append([sign]) }
        }
        return rows.filter { Self.hits(in: $0) >= minSigns }.map { $0[0].t...$0[$0.count - 1].t }
    }

    /// How many different hits a row of signs tells of.
    private static func hits(in row: [BallSign]) -> Int {
        var (count, last) = (0, BallSign?.none)
        for sign in row {
            if let last, sign.t - last.t < (sign.source == last.source ? nextHitS : clockS) { continue }
            count += 1
            last = sign
        }
        return count
    }
}
