import Foundation
import TennisCore

/// How well the tapped crossings agree, in words.
struct LinesFit: Equatable, Sendable {
    let points: Int
    /// Metres.
    let error: Double

    init(points: Int, error: Double) {
        self.points = points
        self.error = error
    }

    init(_ record: CalibrationRecord) { self.init(points: record.points.count, error: record.rmsM) }

    var readiness: Readiness {
        switch CalibrationSolver.quality(error) {
        case .good: return .good
        case .fair, .poor: return .warning
        case .bad: return .error
        }
    }

    var title: String {
        switch CalibrationSolver.quality(error) {
        case .good: return "Tốt"
        case .fair: return "Tạm"
        case .poor: return "Kém"
        case .bad: return "Chưa đạt"
        }
    }

    var text: String { "\(title) · lệch \(Format.number(error * 100)) cm" }
}
