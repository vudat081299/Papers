/// The parts of a film with a ball in play, from the sounds of the ball, the strokes of the Watch and whether anybody was in the picture.
/// All times are on the video clock.
public enum PlayFinder {
    /// `looks`: when the picture was looked at, and whether it held a person. `from`, `to`: the ends of the film.
    public static func plays(hits: [Double], strokes: [Double], looks: [(t: Double, sees: Bool)], from: Double, to: Double) -> [PlayRecord] {
        var heard: [Double] = []
        for hit in hits.sorted() where PlaySound.isNew(hit, after: heard.last) { heard.append(hit) }
        let marks = heard.filter { PlaySound.hasPeople(at: $0, looks) != false }.map { (t: $0, isStroke: false) } + strokes.map { (t: $0, isStroke: true) }

        var plays: [PlayRecord] = []
        for mark in marks.sorted(by: { $0.t < $1.t }) {
            let start = max(from, mark.t - TennisConfig.playBefore)
            let end = min(to, mark.t + TennisConfig.playAfter)
            guard end > start else { continue }
            if plays.last.map({ start > $0.endT }) ?? true { plays.append(PlayRecord(startT: start, endT: end, hits: 0, strokes: 0, sure: false)) }
            plays[plays.count - 1].endT = end
            if mark.isStroke { plays[plays.count - 1].strokes += 1 } else { plays[plays.count - 1].hits += 1 }
        }
        for index in plays.indices { plays[index].sure = plays[index].strokes > 0 || plays[index].hits >= 2 }
        return plays
    }
}

/// Which sounds count. `PlayFinder` asks after the session, `PlayGate` while it is filmed.
enum PlaySound {
    static func isNew(_ hit: Double, after last: Double?) -> Bool { last.map { hit - $0 >= TennisConfig.playMinGap } ?? true }

    /// `nil`: nobody looked around that time, so nothing speaks against the sound.
    static func hasPeople(at hit: Double, _ looks: [(t: Double, sees: Bool)]) -> Bool? {
        let near = looks.filter { abs($0.t - hit) <= TennisConfig.playPeopleReach }
        return near.isEmpty ? nil : near.contains(where: \.sees)
    }
}
