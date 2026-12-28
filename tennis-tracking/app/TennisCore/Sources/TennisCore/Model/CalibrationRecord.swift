import Foundation

public struct CalibrationPoint: Codable, Equatable, Sendable {
    /// A name from `Court.points`.
    public var name: String
    public var px: Double
    public var py: Double

    public init(name: String, px: Double, py: Double) { self.name = name; self.px = px; self.py = py }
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

    public init(validFrom: Double, imageWidth: Double, imageHeight: Double, points: [CalibrationPoint],
                homography: [Double], rmsM: Double) {
        self.validFrom = validFrom; self.imageWidth = imageWidth; self.imageHeight = imageHeight
        self.points = points; self.homography = homography; self.rmsM = rmsM
    }

    enum CodingKeys: String, CodingKey {
        case validFrom = "valid_from", imageWidth = "image_width", imageHeight = "image_height"
        case points, homography, rmsM = "rms_m"
    }
}
