import Foundation
import TennisCore

/// One session as the answers over several sessions need it.
struct SessionRows: Sendable {
    var info: SessionInfo
    var rows: [ShotRow]
    /// The two clocks were matched, but nothing confirmed it.
    var isUnverified: Bool

    init(info: SessionInfo, rows: [ShotRow], isUnverified: Bool = false) {
        self.info = info; self.rows = rows; self.isUnverified = isUnverified
    }

    init(_ bundle: SessionBundle) {
        self.init(info: bundle.info, rows: bundle.rows, isUnverified: bundle.sync?.status == .unverified)
    }

    /// Whether the miss analysis can use this session at all: it holds forehands of both groups.
    var countsForMisses: Bool { MissAnalysis.run(rows).sessions > 0 }

    /// Added to every answer that rests on video times. Empty when all sessions were checked.
    static func unverifiedNote(_ count: Int) -> String {
        count == 0 ? "" : " Trong đó \(count) buổi chưa kiểm được giờ giữa Watch và video."
    }
}
