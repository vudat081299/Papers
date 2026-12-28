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
    var blocks: Int { blocksPerArm * 2 }
    var strokes: Int { blocks * strokesPerBlock }

    /// A guess, not a measurement, to the nearest ten minutes: see `pace`. Warming up is not in it.
    var minutes: Int {
        let seconds = Double(strokes) * Self.secondsPerStroke + Double(blocks) * Self.secondsBetweenBlocks
        return max(10, Int((seconds / 600).rounded()) * 10)
    }

    private static let secondsPerStroke = 6.0
    private static let secondsBetweenBlocks = 60.0
    static let pace = "Thời gian là ước chừng: 6 giây mỗi cú, một phút đổi lượt, chưa kể khởi động."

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
