import Foundation

enum ClapPairing {
    /// Groups found twice because audio is read in overlapping windows.
    static func merged(_ groups: [[Double]]) -> [[Double]] {
        groups.filter { !$0.isEmpty }.sorted { $0[0] < $1[0] }.reduce(into: []) { result, group in
            if let last = result.last, group[0] - last[0] < 0.2 { return }
            result.append(group)
        }
    }
}
