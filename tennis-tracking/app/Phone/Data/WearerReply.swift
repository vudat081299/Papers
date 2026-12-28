import Foundation
import TennisCore

/// What the player said about one place in the video.
struct WearerReply: Equatable, Sendable {
    var askedAt: Double
    var answers: [SessionWork.WearerAnswer]

    /// The same person on the same frame lands on the same spot; this only allows for a finger instead of a box.
    static let sameSpot = 1.0

    /// Where the guess was right, its track counts at once. "Not in the picture" drops the whole track; whoever came after it
    /// has a question of their own. From the first other person shown the video is looked at again.
    static func apply(_ replies: [WearerReply], to work: inout SessionWork, positions: inout [PositionRecord]) {
        var again = Double.infinity
        for reply in replies {
            work.wearer.removeAll { old in reply.answers.contains { $0.tVideo == old.tVideo } }
            work.wearer += reply.answers
            guard let index = work.unsure.firstIndex(where: { $0.tVideo == reply.askedAt }) else {
                again = min(again, reply.askedAt)
                continue
            }
            let place = work.unsure.remove(at: index)
            guard reply.answers.count == 1, let own = reply.answers[0].position else {
                let last = work.wearer.lastIndex { $0.tVideo == reply.askedAt && $0.position == nil }
                if let last { work.wearer[last].absentUntil = reply.answers.dropFirst().first?.tVideo ?? place.track.last?.tVideo }
                if reply.answers.count > 1 { again = min(again, reply.askedAt) }
                continue
            }
            let shown = reply.answers[0].tVideo
            let guess = place.track.min { abs($0.tVideo - shown) < abs($1.tVideo - shown) }?.point
            if let guess, own.distance(to: guess) <= sameSpot {
                let times = Set(place.track.map(\.tVideo))
                positions.removeAll { times.contains($0.tVideo) }
                positions += place.track
            } else {
                again = min(again, reply.askedAt)
            }
        }
        work.wearer.sort { $0.tVideo < $1.tVideo }
        if again < .infinity {
            work.positionsDone = false
            work.askingAt = nil
            work.locatedUntil = work.locatedUntil.map { min($0, again) }
            work.unsure.removeAll { $0.tVideo >= again }
            positions.removeAll { $0.tVideo >= again }
        }
        positions.sort { $0.tVideo < $1.tVideo }
    }
}
