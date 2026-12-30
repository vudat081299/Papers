import Foundation

/// A real camera over the court: where it stands, how it is turned and its focal length in pixels.
struct CourtCamera {
    var focal: Double
    /// Court axes to camera axes.
    var rotation: Matrix3
    var place: SIMD3<Double>

    /// Log share by which the focal length may miss the one of the lens.
    private static let focalSlack = 0.15

    func drawing(size: SIMD2<Double>) -> CourtDrawing {
        let lens = Matrix3(x: [focal, 0, 0], y: [0, focal, 0], z: [size.x / 2, size.y / 2, 1])
        let away = rotation * place
        return CourtDrawing(lens * Matrix3(x: rotation.x, y: rotation.y, z: SIMD3<Double>.zero - away))
    }

    /// The camera behind a drawing, and how far from square the drawing makes the court: 0 for a drawing a camera can make.
    static func behind(_ drawing: CourtDrawing, focal: Double, size: SIMD2<Double>) -> (camera: CourtCamera, skew: Double) {
        let steps = (0..<25).map { focal * exp(-focalSlack + Double($0) * focalSlack / 12) }
        let all = steps.map { atFocal($0, drawing, size: size) }
        return all.dropFirst().reduce(all[0]) { $1.skew < $0.skew ? $1 : $0 }
    }

    static func atFocal(_ focal: Double, _ drawing: CourtDrawing, size: SIMD2<Double>) -> (camera: CourtCamera, skew: Double) {
        let center = size / 2
        let m = Matrix3(rows: [1 / focal, 0, -center.x / focal, 0, 1 / focal, -center.y / focal, 0, 0, 1]) * drawing.matrix
        let (along, across) = (m.x.length, m.y.length)
        let (a, b) = (m.x / along, m.y / across)
        let up = a.cross(b) / a.cross(b).length
        // Two square axes on either side of the middle of the drawn ones.
        let middle = (a + b) / (a + b).length, aside = up.cross(middle)
        let rotation = Matrix3(x: (middle - aside) / 2.0.squareRoot(), y: (middle + aside) / 2.0.squareRoot(), z: up)
        let place = SIMD3<Double>.zero - rotation.transposed * (m.z / ((along + across) / 2))
        return (CourtCamera(focal: focal, rotation: rotation, place: place), max(abs(a.dot(b)), abs(log(along / across))))
    }
}
