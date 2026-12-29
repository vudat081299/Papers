import Foundation
import TennisCore

/// Pictures and sound that wait in memory until it is known whether they are kept. Pictures are compressed, so they are kept or left out
/// in groups that can be played alone: from one key frame to the next. The sound goes with the pictures of its moment.
struct WaitingFilm<Sample> {
    struct Ready {
        var frames: [Sample] = []
        var sound: [Sample] = []
    }

    private struct Group {
        let start: Double
        var last: Double
        var bytes: Int
        var frames: [Sample]
    }

    /// Longer than any verdict takes. Past one of these limits the oldest group is kept without one.
    private let maxSeconds: Double
    private let maxBytes: Int
    /// Between two groups there may be a break in the filming; the sound of a break belongs to none of them.
    private static var longestPause: Double { 0.5 }

    private var groups: [Group] = []
    private var sound: [(time: Double, sample: Sample)] = []
    private var decided: [(range: Range<Double>, isKept: Bool)] = []
    private var bytes = 0
    /// Length of everything kept so far.
    private(set) var keptSeconds = 0.0

    init(maxSeconds: Double = 12, maxBytes: Int = 48_000_000) {
        self.maxSeconds = maxSeconds
        self.maxBytes = maxBytes
    }

    /// In time order. A picture that needs one that is not here anymore cannot be shown and is refused.
    @discardableResult
    mutating func add(frame: Sample, at time: Double, isKey: Bool, bytes size: Int) -> Bool {
        if isKey {
            groups.append(Group(start: time, last: time, bytes: size, frames: [frame]))
        } else {
            guard !groups.isEmpty else { return false }
            groups[groups.count - 1].last = time
            groups[groups.count - 1].bytes += size
            groups[groups.count - 1].frames.append(frame)
        }
        bytes += size
        return true
    }

    mutating func add(sound sample: Sample, at time: Double) {
        sound.append((time, sample))
        // Without pictures nothing would ever ask for it.
        if groups.isEmpty { sound.removeAll { $0.time < time - maxSeconds } }
    }

    /// Everything that is decided now, in time order. `isOver`: nothing more comes, so what still waits is kept.
    mutating func settle(isOver: Bool = false, _ verdict: (ClosedRange<Double>) -> PlayGate.Verdict) -> Ready {
        var ready = Ready()
        while let group = groups.first, isOver || groups.count > 1 {
            let end = groups.count > 1 && groups[1].start - group.last < Self.longestPause ? groups[1].start : group.last
            var answer = verdict(group.start...end)
            if answer == .wait, isOver || groups[groups.count - 1].last - group.start > maxSeconds || bytes > maxBytes { answer = .keep }
            guard answer != .wait else { break }
            groups.removeFirst()
            bytes -= group.bytes
            decided.append((group.start..<max(end, group.start.nextUp), answer == .keep))
            guard answer == .keep else { continue }
            keptSeconds += end - group.start
            ready.frames += group.frames
        }
        ready.sound = takeSound()
        return ready
    }

    /// The sound of what is decided. It can arrive a little after its pictures.
    private mutating func takeSound() -> [Sample] {
        guard let until = decided.last?.range.upperBound else { return [] }
        let known = sound.prefix { $0.time < until }
        let kept = known.filter { piece in decided.last { $0.range.lowerBound <= piece.time }.map { $0.isKept && $0.range.contains(piece.time) } ?? false }
        sound.removeFirst(known.count)
        decided.removeFirst(max(0, decided.count - 60))
        return kept.map(\.sample)
    }
}
