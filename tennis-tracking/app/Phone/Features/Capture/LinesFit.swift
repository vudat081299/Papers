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
        agreement == .good && standing?.level == .poor ? .warning : agreement
    }

    /// Of the points alone. A phone that stands too low is another matter, with its own words.
    var agreement: Severity {
        switch CalibrationSolver.quality(error, place) {
        case .good: return .good
        case .fair: return .warning
        case .bad: return .error
        }
    }

    /// What tapping again would not change: from here the feet cannot be placed well.
    var concern: (title: String, text: String)? {
        guard let warning = standing?.warning else { return nil }
        return (agreement == .good ? "Vạch khớp tốt, nhưng máy thấp nên chỗ đứng kém chính xác" : "Máy thấp nên chỗ đứng kém chính xác",
                warning + " Nâng máy cao hơn rồi chạm lại vạch.")
    }

    /// For the row of the step, where there is room for one line.
    var summary: String { agreement == .good && concern != nil ? "Vạch khớp, nhưng máy thấp" : text }

    var title: String {
        switch CalibrationSolver.quality(error, place) {
        case .good: return "Tốt"
        case .fair: return "Tạm"
        case .bad: return "Chưa đạt"
        }
    }

    var text: String { "\(title) · lệch \(Format.number(error * 100)) cm" }
}
