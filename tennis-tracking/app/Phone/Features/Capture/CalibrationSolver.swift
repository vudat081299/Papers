import Foundation
import TennisCore

/// Tapped points in, calibration record out.
enum CalibrationSolver {
    struct Solution: Sendable {
        var homography: Homography
        /// Over every crossing, for the file.
        var rmsM: Double
        /// Metres, over the crossings of the player's half: this decides.
        var nearRMS: Double
        /// The crossing without which the others agree best, to be tapped again first. `nil` with too few to tell.
        var worst: String?
    }

    enum Quality: Sendable { case good, fair, bad }

    static func nearBaselineCount(_ points: [CalibrationPoint]) -> Int { count(points, on: "near_base_") }
    static func nearServiceCount(_ points: [CalibrationPoint]) -> Int { count(points, on: "near_service_") }
    static func nearCount(_ points: [CalibrationPoint]) -> Int { count(points, on: "near_") }
    private static func count(_ points: [CalibrationPoint], on line: String) -> Int { points.filter { $0.name.hasPrefix(line) }.count }

    /// SPEC section 4: enough points, not all of them at the far end, where a fit leaves errors of metres near the camera,
    /// and no point so far off the others that the player would be placed wrongly.
    static func isReady(_ points: [CalibrationPoint], solution: Solution?, place: CameraPlace = .corner) -> Bool {
        guard let solution, !isMirrored(points, solution: solution) else { return false }
        return quality(solution.nearRMS, place) != .bad && points.count >= place.minPoints && nearBaselineCount(points) >= place.minBaseline
            && nearServiceCount(points) >= place.minService && nearCount(points) >= place.minNear
    }

    /// Left and right tapped the wrong way round still fit perfectly, but only for a camera that looks from below the court, wherever it stands.
    static func isMirrored(_ points: [CalibrationPoint], solution: Solution) -> Bool {
        let court = points.compactMap { Court.position(named: $0.name) }
        return court.count > TennisConfig.homographyMinPoints && !court.contains(where: solution.homography.isInFront(court:))
    }

    static func solve(_ points: [CalibrationPoint]) -> Solution? {
        guard let homography = fit(points) else { return nil }
        return Solution(homography: homography, rmsM: homography.rms(image: points.map(\.image), court: points.compactMap(\.court)),
                        nearRMS: nearRMS(points, homography), worst: worst(points))
    }

    private static func fit(_ points: [CalibrationPoint]) -> Homography? {
        let court = points.compactMap(\.court)
        return court.count == points.count ? Homography.fit(image: points.map(\.image), court: court) : nil
    }

    static func nearRMS(_ points: [CalibrationPoint], _ homography: Homography) -> Double {
        let near = points.filter { $0.name.hasPrefix("near_") }
        return near.isEmpty ? 0 : homography.rms(image: near.map(\.image), court: near.compactMap(\.court))
    }

    /// Neither the largest error in metres, which is nearly always a far crossing, nor the one that moves the player most, which is one that
    /// few others support. Simulated with a tap 30 to 80 pixels off among eight: this names it 97 times in 100, the others 51 and 27 times.
    private static func worst(_ points: [CalibrationPoint]) -> String? {
        // Four points always fit, five leave nothing to compare.
        guard points.count > TennisConfig.homographyMinPoints + 1 else { return nil }
        let misfits = points.compactMap { left -> (name: String, pixels: Double)? in
            let others = points.filter { $0.name != left.name }
            guard let map = fit(others) else { return nil }
            return (left.name, others.reduce(0) { sum, point in
                let off = point.court.map { map.toImage($0).distance(to: point.image) } ?? 0
                return sum + off * off
            })
        }
        return misfits.min { $0.pixels < $1.pixels }?.name
    }

    static func quality(_ rms: Double, _ place: CameraPlace = .corner) -> Quality {
        rms > place.maxRMS ? .bad : rms <= 0.15 ? .good : .fair
    }

    static func record(_ points: [CalibrationPoint], solution: Solution, width: Double, height: Double, validFrom: Double, place: CameraPlace = .corner,
                       isSnapped: Bool = false) -> CalibrationRecord {
        CalibrationRecord(validFrom: validFrom, imageWidth: width, imageHeight: height, points: points,
                          homography: solution.homography.m, rmsM: solution.rmsM, place: place, snapped: isSnapped ? true : nil)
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

private extension CalibrationPoint {
    var image: Point2 { Point2(x: px, y: py) }
    var court: Point2? { Court.position(named: name) }
}
