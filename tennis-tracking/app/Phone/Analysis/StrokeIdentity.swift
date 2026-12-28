import Foundation
import TennisCore

/// Keeps the id of a stroke across runs, so labels and results still point at it.
enum StrokeIdentity {
    static func ids(for times: [Double], known: [(id: String, t: Double)], within limit: Double) -> [String] {
        let sorted = known.sorted { $0.t < $1.t }
        var pairs: [(gap: Double, new: Int, old: Int)] = []
        for (index, time) in times.enumerated() {
            var old = sorted.partitioningIndex { $0.t > time - limit }
            while old < sorted.count, sorted[old].t < time + limit {
                pairs.append((abs(sorted[old].t - time), index, old))
                old += 1
            }
        }
        var result = [String?](repeating: nil, count: times.count)
        var used: Set<Int> = []
        for pair in pairs.sorted(by: { $0.gap < $1.gap }) where result[pair.new] == nil && !used.contains(pair.old) {
            result[pair.new] = sorted[pair.old].id
            used.insert(pair.old)
        }
        return result.map { $0 ?? UUID().uuidString.lowercased() }
    }
}
