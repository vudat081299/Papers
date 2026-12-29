import Foundation

/// Where the sound of a film has got to. `AVAssetWriter` lays the sound it compresses end to end and forgets the times it came with,
/// so after a break, or one lost buffer, everything later would be heard too early. Silence of the right length keeps it in place.
struct SoundLine {
    /// Shorter than one buffer of the microphone, longer than its clock trembles.
    private static let tolerance = 0.02
    /// Silence comes in pieces, so that an hour of it never lies in memory.
    private static let longestPiece = 1.0

    /// Host time of the first picture; the writer cuts off what comes before.
    private let start: Double
    /// Host time of the next sample.
    private(set) var end: Double

    init(from start: Double) {
        self.start = start
        end = start
    }

    /// How many silent samples go in at `end` before sound that begins at `time`. Ask again after adding them; 0: the sound itself is next.
    func silence(before time: Double, rate: Double) -> Int {
        let gap = time - end
        guard gap > Self.tolerance else { return 0 }
        return Int(((gap > Self.longestPiece + Self.tolerance ? Self.longestPiece : gap) * rate).rounded())
    }

    mutating func add(from time: Double, count: Int, rate: Double) {
        let seconds = Double(count) / rate
        end = time < start ? max(end, time + seconds) : end + seconds
    }
}
