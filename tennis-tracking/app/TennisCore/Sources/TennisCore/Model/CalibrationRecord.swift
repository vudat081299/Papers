import Foundation

public struct CalibrationPoint: Codable, Equatable, Sendable {
    /// A name from `Court.points`.
    public var name: String
    public var px: Double
    public var py: Double

    public init(name: String, px: Double, py: Double) { self.name = name; self.px = px; self.py = py }
}

/// Where the phone stands. Both look at the half the player stands on, which is `near_` in every name of a crossing.
public enum CameraPlace: String, Codable, CaseIterable, Sendable {
    /// Behind a corner of the court, looking at the net.
    case corner
    /// Beside a net post, looking back at the player.
    case net
}

public struct CalibrationRecord: Codable, Equatable, Sendable {
    /// Video seconds from which this calibration applies.
    public var validFrom: Double
    public var imageWidth: Double
    public var imageHeight: Double
    public var points: [CalibrationPoint]
    /// Image → court, nine numbers row by row.
    public var homography: [Double]
    public var rmsM: Double
    /// Missing in older files, which all come from behind a corner.
    public var place: CameraPlace?
    /// The app pulled the lines onto the paint; `points` are the crossings of those lines, not the taps. Missing otherwise.
    public var snapped: Bool?
    /// Why nobody knows where the lines are from `validFrom` on; such a record has no points and no homography.
    public var unknown: String?
    /// From this moment the phone stood still in its new place, so lines marked later hold from here.
    public var settledT: Double?

    /// The session went on after the phone was taken away.
    public static let reopened = "reopened"
    /// The phone was bumped or turned while it filmed.
    public static let moved = "moved"

    public init(validFrom: Double, imageWidth: Double, imageHeight: Double, points: [CalibrationPoint],
                homography: [Double], rmsM: Double, place: CameraPlace? = nil, snapped: Bool? = nil) {
        self.validFrom = validFrom; self.imageWidth = imageWidth; self.imageHeight = imageHeight
        self.points = points; self.homography = homography; self.rmsM = rmsM; self.place = place
        self.snapped = snapped
    }

    /// "Unknown from here": where the phone stood before no longer counts.
    public init(unknown reason: String, from validFrom: Double, settledT: Double, like last: CalibrationRecord? = nil) {
        self.init(validFrom: validFrom, imageWidth: last?.imageWidth ?? 0, imageHeight: last?.imageHeight ?? 0, points: [],
                  homography: [], rmsM: 0, place: last?.place)
        unknown = reason
        self.settledT = settledT
    }

    public var hasLines: Bool { unknown == nil && !homography.isEmpty }

    /// Whether anything on the opponent's half says that the lines fit there too.
    public var fitsFarHalf: Bool { snapped == true || points.isEmpty || points.contains { $0.name.hasPrefix("far_") } }

    public var cameraPlace: CameraPlace { place ?? .corner }

    enum CodingKeys: String, CodingKey {
        case validFrom = "valid_from", imageWidth = "image_width", imageHeight = "image_height"
        case points, homography, rmsM = "rms_m", place, snapped, unknown, settledT = "settled_t"
    }
}
