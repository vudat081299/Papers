import Foundation
import TennisCore

/// Tapped points in, calibration record out.
enum CalibrationSolver {
    struct Solution: Sendable {
        var homography: Homography
        var rmsM: Double
        /// The point that disagrees most with the others, to tap again first.
        var worst: (name: String, metres: Double)?
    }

    enum Quality: Sendable { case good, fair, poor, bad }

    static func nearBaselineCount(_ points: [CalibrationPoint]) -> Int {
        points.filter { $0.name.hasPrefix("near_base_") }.count
    }

    /// SPEC section 4: enough points, not all of them at the far end, where a fit leaves errors of metres near the camera,
    /// and no point so far off the others that the player would be placed wrongly.
    static func isReady(_ points: [CalibrationPoint], solution: Solution?) -> Bool {
        guard let solution, !isMirrored(points, solution: solution) else { return false }
        return quality(solution.rmsM) != .bad && points.count >= TennisConfig.calibrationMinPoints && nearBaselineCount(points) >= TennisConfig.calibrationMinNearBaseline
    }

    /// Left and right tapped the wrong way round still fit perfectly, but only for a camera that looks from below the court.
    static func isMirrored(_ points: [CalibrationPoint], solution: Solution) -> Bool {
        let court = points.compactMap { Court.position(named: $0.name) }
        return court.count > TennisConfig.homographyMinPoints && !court.contains(where: solution.homography.isInFront(court:))
    }

    static func solve(_ points: [CalibrationPoint]) -> Solution? {
        let known = points.compactMap { point in Court.position(named: point.name).map { (point, $0) } }
        let image = known.map { Point2(x: $0.0.px, y: $0.0.py) }
        let court = known.map(\.1)
        guard let homography = Homography.fit(image: image, court: court) else { return nil }
        let errors = known.map { (name: $0.0.name, metres: homography.toCourt(Point2(x: $0.0.px, y: $0.0.py)).distance(to: $0.1)) }
        return Solution(homography: homography, rmsM: homography.rms(image: image, court: court),
                        worst: errors.max { $0.metres < $1.metres })
    }

    static func quality(_ rms: Double) -> Quality {
        if rms <= 0.15 { return .good }
        if rms <= 0.35 { return .fair }
        return rms <= TennisConfig.calibrationMaxRMS ? .poor : .bad
    }

    static func record(_ points: [CalibrationPoint], solution: Solution, width: Double, height: Double, validFrom: Double) -> CalibrationRecord {
        CalibrationRecord(validFrom: validFrom, imageWidth: width, imageHeight: height, points: points,
                          homography: solution.homography.m, rmsM: solution.rmsM)
    }

    /// Centres of the one-metre squares around the court that are inside the picture.
    static func visibleCells(_ homography: Homography, width: Double, height: Double) -> [Point2] {
        var cells: [Point2] = []
        for x in stride(from: -4.5, through: Court.length + 4.5, by: 1) {
            for y in stride(from: -2.5, through: Court.width + 2.5, by: 1) {
                let ground = Point2(x: x, y: y)
                guard homography.isInFront(court: ground) else { continue }
                let p = homography.toImage(ground)
                if p.x >= 0, p.x <= width, p.y >= 0, p.y <= height { cells.append(ground) }
            }
        }
        return cells
    }
}
