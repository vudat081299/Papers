import Foundation

public enum SyncStatus: String, Codable, Sendable { case ok, unverified, failed }
public enum SyncAnchorUse: String, Codable, Sendable { case fit, check }

public struct SyncAnchor: Codable, Equatable, Sendable {
    public var tWatch: Double
    public var tVideo: Double
    public var use: SyncAnchorUse

    public init(tWatch: Double, tVideo: Double, use: SyncAnchorUse) {
        self.tWatch = tWatch; self.tVideo = tVideo; self.use = use
    }

    enum CodingKeys: String, CodingKey { case tWatch = "t_watch", tVideo = "t_video", use }
}

public struct SyncRecord: Codable, Equatable, Sendable {
    /// `t_video = a · t_watch + b`. Meaningless when `status` is `failed`.
    public var a: Double
    public var b: Double
    public var status: SyncStatus
    public var holdoutErrorS: Double?
    public var anchors: [SyncAnchor]
    /// Median offset left over when strokes are matched after the clap fit; `nil` when not checked.
    public var strokeOffsetS: Double?

    public init(a: Double, b: Double, status: SyncStatus, holdoutErrorS: Double? = nil, anchors: [SyncAnchor] = [],
                strokeOffsetS: Double? = nil) {
        self.a = a; self.b = b; self.status = status
        self.holdoutErrorS = holdoutErrorS; self.anchors = anchors; self.strokeOffsetS = strokeOffsetS
    }

    public func toVideo(_ tWatch: Double) -> Double { a * tWatch + b }
    public func toWatch(_ tVideo: Double) -> Double { (tVideo - b) / a }

    enum CodingKeys: String, CodingKey {
        case a, b, status, holdoutErrorS = "holdout_error_s", anchors, strokeOffsetS = "stroke_offset_s"
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(a, forKey: .a)
        try box.encode(b, forKey: .b)
        try box.encode(status, forKey: .status)
        try box.encode(holdoutErrorS, forKey: .holdoutErrorS)
        try box.encode(anchors, forKey: .anchors)
        try box.encode(strokeOffsetS, forKey: .strokeOffsetS)
    }
}
