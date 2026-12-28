import Foundation

/// Do the strokes fit the hands the player declared? Only a reason to ask, never to change anything.
///
/// A stroke of a left-hander looks like another stroke of a right-hander, but not quite: the model is surer of the
/// right version. And it is seldom sure of anything on the wrist without the racket.
public enum HandVerdict: String, Codable, Sendable, CaseIterable {
    case fine
    case racketHandSwapped = "racket_hand_swapped"
    /// Declared on the racket hand, but it looks like the other arm; and the other way round.
    case notOnRacketHand = "not_on_racket_hand"
    case onRacketHand = "on_racket_hand"
    case tooFew = "too_few"

    /// One row of probabilities of the racket-hand model per peak, in the order of `TennisConfig.modelClasses`:
    /// windows as declared, and the same ones mirrored.
    public init(declared: [[Double]], mirrored: [[Double]], wornOnRacketHand: Bool) {
        precondition(declared.count == mirrored.count, "two versions of every peak")
        let peaks = zip(declared, mirrored).map { (ours: Self.confidence($0), theirs: Self.confidence($1)) }
        let clear = Self.share(peaks) { max($0.ours, $0.theirs) >= TennisConfig.handSure }
        let hasEnoughPeaks = peaks.count >= TennisConfig.handMinPeaks
        guard wornOnRacketHand else {
            self = !hasEnoughPeaks ? .tooFew : clear >= TennisConfig.handRacketArmFrom ? .onRacketHand : .fine
            return
        }
        if hasEnoughPeaks, clear <= TennisConfig.handOtherArmUpto {
            self = .notOnRacketHand
            return
        }
        let strokes = peaks.filter { max($0.ours, $0.theirs) >= TennisConfig.minConfidence }
        if strokes.count < TennisConfig.handMinStrokes {
            self = .tooFew
        } else {
            self = Self.share(strokes) { $0.theirs > $0.ours } > TennisConfig.handSwappedShare ? .racketHandSwapped : .fine
        }
    }

    /// How sure the model is that this is a stroke of one certain kind.
    private static func confidence(_ probabilities: [Double]) -> Double {
        zip(TennisConfig.modelClasses, probabilities).filter { $0.0 != .none }.map(\.1).max() ?? 0
    }

    private static func share<Item>(_ items: [Item], where holds: (Item) -> Bool) -> Double {
        items.isEmpty ? 0 : Double(items.filter(holds).count) / Double(items.count)
    }
}
