import Foundation

public struct StrokeEvent: Codable, Equatable, Sendable, Identifiable {
    public var eventID: String
    public var tWatch: Double
    /// `nil` while the two clocks are not matched.
    public var tVideo: Double?
    public var peakDPS: Double
    public var kind: StrokeKind
    public var confidence: Double

    public var id: String { eventID }

    public init(eventID: String, tWatch: Double, tVideo: Double?, peakDPS: Double, kind: StrokeKind, confidence: Double) {
        self.eventID = eventID; self.tWatch = tWatch; self.tVideo = tVideo
        self.peakDPS = peakDPS; self.kind = kind; self.confidence = confidence
    }

    enum CodingKeys: String, CodingKey {
        case eventID = "event_id", tWatch = "t_watch", tVideo = "t_video", peakDPS = "peak_dps", kind, confidence
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(eventID, forKey: .eventID)
        try box.encode(tWatch, forKey: .tWatch)
        try box.encode(tVideo, forKey: .tVideo)
        try box.encode(peakDPS, forKey: .peakDPS)
        try box.encode(kind, forKey: .kind)
        try box.encode(confidence, forKey: .confidence)
    }
}

public struct StrokeFile: Codable, Equatable, Sendable {
    public var modelVersion: String
    /// Constants the run used, by name; when they change the app names the strokes again.
    public var config: [String: Double]
    public var strokes: [StrokeEvent]

    public init(modelVersion: String, config: [String: Double] = StrokeFile.currentConfig, strokes: [StrokeEvent]) {
        self.modelVersion = modelVersion; self.config = config; self.strokes = strokes
    }

    public static let currentConfig: [String: Double] = [
        "stroke_min_dps": TennisConfig.strokeThresholdDPS,
        "stroke_min_separation": TennisConfig.strokeMinDistance,
        "min_confidence": TennisConfig.minConfidence,
        "min_confidence_volley": TennisConfig.minConfidenceVolley,
        "scan_threshold": TennisConfig.scanThreshold
    ]

    enum CodingKeys: String, CodingKey { case modelVersion = "model_version", config, strokes }
}

public struct StrokeLabel: Codable, Equatable, Sendable, Identifiable {
    public var eventID: String
    public var tWatch: Double
    public var kind: StrokeKind
    public var deleted: Bool
    public var author: String
    /// Seconds since 1970.
    public var updatedAt: Double

    public var id: String { eventID }

    public init(eventID: String, tWatch: Double, kind: StrokeKind, deleted: Bool = false, author: String,
                updatedAt: Double = Date().timeIntervalSince1970) {
        self.eventID = eventID; self.tWatch = tWatch; self.kind = kind
        self.deleted = deleted; self.author = author; self.updatedAt = updatedAt
    }

    enum CodingKeys: String, CodingKey {
        case eventID = "event_id", tWatch = "t_watch", kind, deleted, author, updatedAt = "updated_at"
    }
}

public struct OutcomeRecord: Codable, Equatable, Sendable, Identifiable {
    public var eventID: String
    /// Finds the stroke again after `strokes.json` was made anew; `nil` in files written before the field existed.
    public var tWatch: Double?
    public var outcome: ShotOutcome
    /// Seconds since 1970.
    public var updatedAt: Double

    public var id: String { eventID }

    public init(eventID: String, tWatch: Double?, outcome: ShotOutcome, updatedAt: Double = Date().timeIntervalSince1970) {
        self.eventID = eventID; self.tWatch = tWatch; self.outcome = outcome; self.updatedAt = updatedAt
    }

    enum CodingKeys: String, CodingKey { case eventID = "event_id", tWatch = "t_watch", outcome, updatedAt = "updated_at" }
}
