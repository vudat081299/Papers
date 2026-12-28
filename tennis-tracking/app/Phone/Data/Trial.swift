import Foundation
import TennisCore

/// A before/after comparison. The order of the blocks is drawn once, when the trial is made.
struct Trial: Codable, Equatable, Identifiable, Sendable {
    struct Run: Codable, Equatable, Sendable {
        var index: Int
        var sessionID: String
        var blockID: String
    }

    /// A choice of shot works at once or not at all; a new movement usually gets worse before it gets better.
    enum Change: String, Codable, CaseIterable, Sendable {
        case tactic, technique

        var title: String { self == .tactic ? "Chiến thuật" : "Kỹ thuật" }
        var detail: String {
            self == .tactic ? "Chọn hướng, độ cao, chỗ đứng: làm được ngay." : "Cách vung, cầm vợt, bước chân: cơ thể cần thời gian để quen."
        }
    }

    var id: String
    var name: String
    var oldWay: String
    var newWay: String
    var strokesPerBlock: Int
    var seed: UInt64
    var order: [String]
    var createdAt: Date
    var runs: [Run] = []
    /// `nil` in trials made before the app asked.
    var change: Change?

    static func draw(name: String, oldWay: String, newWay: String, blocksPerArm: Int, strokesPerBlock: Int, change: Change? = nil,
                     seed: UInt64 = .random(in: .min ... .max), now: Date = Date()) -> Trial {
        Trial(id: UUID().uuidString.lowercased(), name: name, oldWay: oldWay, newWay: newWay, strokesPerBlock: strokesPerBlock,
              seed: seed, order: TrialPlan.make(blocksPerArm: max(blocksPerArm, TennisConfig.trialMinBlocks), seed: seed), createdAt: now,
              change: change)
    }

    /// First block not played yet; a block that was played over keeps its place in the order.
    var nextIndex: Int? {
        let done = Set(runs.map(\.index))
        return order.indices.first { !done.contains($0) }
    }

    var blocksLeft: Int { order.count - Set(runs.map(\.index)).count }

    func isNewWay(_ index: Int) -> Bool { order[index] == "new" }
    func way(_ index: Int) -> String { isNewWay(index) ? newWay : oldWay }
    func armTitle(_ index: Int) -> String { isNewWay(index) ? "Cách mới" : "Cách cũ" }
    func blockID(_ index: Int) -> String { "\(id)-\(index + 1)" }

    /// Blocks that brought nothing are offered again.
    mutating func replay(_ indices: [Int]) { runs.removeAll { indices.contains($0.index) } }

    mutating func record(index: Int, sessionID: String) {
        runs.removeAll { $0.index == index }
        runs.append(Run(index: index, sessionID: sessionID, blockID: blockID(index)))
    }
}
