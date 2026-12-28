import Foundation
import TennisCore

/// A trial being filled in. The order of the blocks is drawn only when it is made.
struct TrialDraft: Equatable {
    var name = ""
    var oldWay = ""
    var newWay = ""
    var change: Trial.Change?
    var blocksPerArm = TennisConfig.trialMinBlocks
    var strokesPerBlock = TennisConfig.trialBlockStrokes

    var isComplete: Bool { ![name, oldWay, newWay].contains { Self.trimmed($0).isEmpty } }
    var strokes: Int { blocksPerArm * 2 * strokesPerBlock }

    /// Blocks carry the trial's name, and the Mac groups them by it.
    func nameIsTaken(in trials: [Trial]) -> Bool {
        trials.contains { $0.name.compare(Self.trimmed(name), options: .caseInsensitive) == .orderedSame }
    }

    func draw() -> Trial {
        Trial.draw(name: Self.trimmed(name), oldWay: Self.trimmed(oldWay), newWay: Self.trimmed(newWay), blocksPerArm: blocksPerArm,
                   strokesPerBlock: strokesPerBlock, change: change)
    }

    private static func trimmed(_ text: String) -> String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
}
