import Foundation

/// Finds strokes again by their times, after their ids have changed.
enum NearestStrokes {
    typealias Place = (id: String, t: Double)

    /// The new id of each lost stroke. The closest two go together first and nothing is taken twice; a lost stroke with nothing
    /// within `eventMatchSeconds` is left out.
    static func find(_ lost: [Place], among free: [Place]) -> [String: String] {
        var pairs: [(gap: Double, lost: Place, free: Place)] = []
        for old in lost {
            for new in free where abs(new.t - old.t) < TennisConfig.eventMatchSeconds { pairs.append((abs(new.t - old.t), old, new)) }
        }
        var result: [String: String] = [:]
        var taken: Set<String> = []
        for pair in pairs.sorted(by: { ($0.gap, $0.free.t, $0.lost.id) < ($1.gap, $1.free.t, $1.lost.id) })
        where result[pair.lost.id] == nil && taken.insert(pair.free.id).inserted {
            result[pair.lost.id] = pair.free.id
        }
        return result
    }
}
