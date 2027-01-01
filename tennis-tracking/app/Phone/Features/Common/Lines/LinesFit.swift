import Foundation
import TennisCore

/// How well the marked lines agree, in words.
struct LinesFit: Equatable, Sendable {
    let points: Int
    /// Metres, on the player's half.
    let error: Double
    let place: CameraPlace
    /// The app pulled the lines onto the paint, so the error says nothing: the points come from the lines.
    let isSnapped: Bool
    /// Four points always agree, so of what the hand drew only the eye can tell how well it fits.
    var isByHand: Bool { !isSnapped && points <= TennisConfig.homographyMinPoints }
    /// Where strokes are hit and the picture does not reach; `nil` when it holds nearly all of it.
    let missing: MissingGround?
    /// `nil` when it was not worked out.
    let standing: StandingAccuracy?

    init(points: Int, error: Double, place: CameraPlace = .corner, isSnapped: Bool = false, standing: StandingAccuracy? = nil,
         missing: MissingGround? = nil) {
        self.place = place
        self.isSnapped = isSnapped
        self.standing = standing
        self.missing = missing
        self.points = points
        self.error = error
    }

    init(_ record: CalibrationRecord) {
        let isTold = record.points.contains { $0.name.hasPrefix("near_") }
        let error = isTold ? Homography(m: record.homography).map { CalibrationSolver.nearRMS(record.points, $0) } ?? record.rmsM : record.rmsM
        self.init(points: record.points.count, error: error, place: record.cameraPlace, isSnapped: record.snapped == true, standing: StandingAccuracy(record),
                  missing: MissingGround(record))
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

    /// What marking again would not change: from here the feet cannot be placed well.
    var concern: (title: String, text: String)? {
        guard let warning = standing?.warning else { return nil }
        return (agreement == .good && !isByHand ? "Vạch khớp tốt, nhưng máy thấp nên chỗ đứng kém chính xác" : "Máy thấp nên chỗ đứng kém chính xác",
                warning + " Nâng máy cao hơn rồi đánh dấu lại vạch.")
    }

    /// For the row of the step, where there is room for one line.
    var summary: String {
        guard agreement == .good, !isByHand || concern != nil || missing != nil else { return text }
        return concern != nil ? "Đã có vạch, nhưng máy thấp" : missing != nil ? "Đã có vạch, hình thiếu một góc" : text
    }

    var title: String {
        if isByHand { return "Đã đánh dấu" }
        switch CalibrationSolver.quality(error, place) {
        case .good: return "Tốt"
        case .fair: return "Tạm"
        case .bad: return "Chưa đạt"
        }
    }

    var detail: String { isSnapped ? "app đã kéo vào vạch sơn" : isByHand ? "bạn tự kéo" : "lệch \(Format.number(error * 100)) cm" }

    var text: String { "\(title) · \(detail)" }
}
