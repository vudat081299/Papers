import Foundation
import TennisCore

/// `plays.json` of one session: made from the sounds of its film and the strokes of the Watch, and when it is out of date.
enum PlaySearch {
    /// `nil` without a film.
    static func file(hits: [Double], in bundle: SessionBundle) -> PlayFile? {
        guard let first = bundle.frames.first, let last = bundle.frames.last else { return nil }
        let strokes = (bundle.strokes?.strokes ?? []).compactMap(\.tVideo)
        return PlayFile(hits: hits, plays: PlayFinder.plays(hits: hits, strokes: strokes, looks: [], from: first, to: last))
    }

    /// The constants, the strokes and the two clocks are all part of it. The sounds stay the same, so they are never listened to again.
    static func isCurrent(_ bundle: SessionBundle) -> Bool {
        guard let plays = bundle.plays else { return false }
        return file(hits: plays.hits, in: bundle) == plays
    }
}
