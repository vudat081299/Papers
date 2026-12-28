import Foundation

public struct PositionRecord: Codable, Equatable, Sendable {
    public var tVideo: Double
    public var x: Double?
    public var y: Double?
    public var seen: Bool

    public init(tVideo: Double, point: Point2?) {
        self.tVideo = tVideo; self.x = point?.x; self.y = point?.y; self.seen = point != nil
    }

    public var point: Point2? {
        guard seen, let x, let y else { return nil }
        return Point2(x: x, y: y)
    }

    enum CodingKeys: String, CodingKey { case tVideo = "t_video", x, y, seen }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(tVideo, forKey: .tVideo)
        try box.encode(x, forKey: .x)
        try box.encode(y, forKey: .y)
        try box.encode(seen, forKey: .seen)
    }
}

public struct BlockRecord: Codable, Equatable, Sendable, Identifiable {
    public var blockID: String
    /// `nil` outside a trial.
    public var trialID: String?
    public var startT: Double
    public var endT: Double
    public var drill: String?
    /// `"old"`, `"new"`, or `nil` outside a trial.
    public var arm: String?
    public var plannedStrokes: Int?
    /// Blocks drawn for the whole trial; `nil` outside a trial.
    public var plannedBlocks: Int?

    public var id: String { blockID }

    public init(blockID: String, trialID: String?, startT: Double, endT: Double, drill: String?, arm: String?,
                plannedStrokes: Int?, plannedBlocks: Int?) {
        self.blockID = blockID; self.trialID = trialID; self.plannedBlocks = plannedBlocks
        self.startT = startT; self.endT = endT
        self.drill = drill; self.arm = arm; self.plannedStrokes = plannedStrokes
    }

    enum CodingKeys: String, CodingKey {
        case blockID = "block_id", trialID = "trial_id", startT = "start_t", endT = "end_t", drill, arm
        case plannedStrokes = "planned_strokes", plannedBlocks = "planned_blocks"
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(blockID, forKey: .blockID)
        try box.encode(trialID, forKey: .trialID)
        try box.encode(startT, forKey: .startT)
        try box.encode(endT, forKey: .endT)
        try box.encode(drill, forKey: .drill)
        try box.encode(arm, forKey: .arm)
        try box.encode(plannedStrokes, forKey: .plannedStrokes)
        try box.encode(plannedBlocks, forKey: .plannedBlocks)
    }
}
