import Foundation
import TennisCore

/// How well the tapped crossings agree, in words.
struct LinesFit: Equatable, Sendable {
    let points: Int
    /// Metres, on the player's half.
    let error: Double
    let place: CameraPlace
    /// `nil` when it was not worked out.
    let standing: StandingAccuracy?

    init(points: Int, error: Double, place: CameraPlace = .corner, standing: StandingAccuracy? = nil) {
        self.place = place
        self.standing = standing
        self.points = points
        self.error = error
    }

    init(_ record: CalibrationRecord) {
        let isTold = CalibrationSolver.nearCount(record.points) > 0
        let error = isTold ? Homography(m: record.homography).map { CalibrationSolver.nearRMS(record.points, $0) } ?? record.rmsM : record.rmsM
        self.init(points: record.points.count, error: error, place: record.cameraPlace, standing: StandingAccuracy(record))
    }

    var readiness: Severity {
        switch CalibrationSolver.quality(error, place) {
        case .good where standing?.level != .poor: return .good
        case .good, .fair: return .warning
        case .bad: return .error
        }
    }

    var title: String {
        switch CalibrationSolver.quality(error, place) {
        case .good: return "Tốt"
        case .fair: return "Tạm"
        case .bad: return "Chưa đạt"
        }
    }

    var text: String { "\(title) · lệch \(Format.number(error * 100)) cm" }
}
