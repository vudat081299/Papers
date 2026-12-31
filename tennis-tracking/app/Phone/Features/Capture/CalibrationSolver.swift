import Foundation
import TennisCore

/// Marked points in, calibration record out. Nothing here sends the player back: whether the yellow lines lie on the paint, the eye tells.
enum CalibrationSolver {
    enum Quality: Sendable { case good, fair, bad }

    static func fit(_ points: [CalibrationPoint]) -> Homography? {
        let court = points.compactMap(\.court)
        return court.count == points.count ? Homography.fit(image: points.map(\.image), court: court) : nil
    }

    static func nearRMS(_ points: [CalibrationPoint], _ homography: Homography) -> Double {
        let near = points.filter { $0.name.hasPrefix("near_") }
        return near.isEmpty ? 0 : homography.rms(image: near.map(\.image), court: near.compactMap(\.court))
    }

    static func quality(_ rms: Double, _ place: CameraPlace = .corner) -> Quality {
        rms > place.maxRMS ? .bad : rms <= 0.15 ? .good : .fair
    }

    static func record(_ points: [CalibrationPoint], _ homography: Homography, width: Double, height: Double, validFrom: Double,
                       place: CameraPlace = .corner) -> CalibrationRecord {
        CalibrationRecord(validFrom: validFrom, imageWidth: width, imageHeight: height, points: points, homography: homography.m,
                          rmsM: homography.rms(image: points.map(\.image), court: points.compactMap(\.court)), place: place)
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
