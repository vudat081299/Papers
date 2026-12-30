import Foundation

/// Finds the real camera whose drawing lies closest to a given one over the visible court.
/// A few rough taps make a drawing that no camera can make; this takes the bend out.
struct CameraFit {
    private let focal: Double
    private let size: SIMD2<Double>
    private let points: [(court: SIMD2<Double>, place: SIMD2<Double>)]

    private static let grid = CourtDrawing.ground(from: 0, to: Court.length, rows: 9, columns: 5)
    private static let rounds = 15, tries = 8

    /// The drawing itself when too little of the court is visible.
    static func nearest(to drawing: CourtDrawing, focal: Double, size: SIMD2<Double>) -> CourtDrawing {
        CameraFit(drawing, focal: focal, size: size)?.solve(from: drawing)?.drawing(size: size) ?? drawing
    }

    private init?(_ drawing: CourtDrawing, focal: Double, size: SIMD2<Double>) {
        self.focal = focal; self.size = size
        points = Self.grid.compactMap { court in
            let (place, depth) = drawing.project(court)
            let visible = depth > 1e-9 && place.x > 0 && place.x < size.x && place.y > 0 && place.y < size.y
            return visible ? (court, place) : nil
        }
        guard points.count >= 4 else { return nil }
    }

    /// Damped least squares over 7 numbers: a turn, the place, the log of the focal length.
    private func solve(from drawing: CourtDrawing) -> CourtCamera? {
        var camera = start(drawing)
        guard var misses = misses(camera) else { return nil }
        var damping = 1e-3
        for _ in 0..<Self.rounds {
            var slopes: [[Double]] = []
            for i in 0..<7 {
                var nudge = [Double](repeating: 0, count: 7)
                nudge[i] = 1e-5
                guard let nudged = self.misses(moved(camera, nudge)) else { return nil }
                slopes.append(zip(nudged, misses).map { ($0 - $1) / 1e-5 })
            }
            let square = slopes.map { a in slopes.map { dot(a, $0) } }, pull = slopes.map { -dot($0, misses) }
            var better = false
            for _ in 0..<Self.tries {
                var damped = square
                for i in damped.indices { damped[i][i] += damping * (square[i][i] + 1e-9) }
                guard let step = Cholesky(lower: damped)?.solve(pull) else { return camera }
                let next = moved(camera, step)
                if let nextMisses = self.misses(next), dot(nextMisses, nextMisses) < dot(misses, misses) {
                    camera = next; misses = nextMisses; damping = max(damping / 5, 1e-7)
                    better = true
                    break
                }
                damping *= 5
            }
            guard better else { break }
        }
        return camera
    }

    /// A camera at a height a phone can have, turned so that it sees the points as nearly as it can in the right directions.
    private func start(_ drawing: CourtDrawing) -> CourtCamera {
        var place = CourtCamera.atFocal(focal, drawing, size: size).camera.place
        place.x = min(max(place.x, -9), 33)
        place.y = min(max(place.y, -9), 20)
        place.z = (place.z < 0 ? -1 : 1) * min(max(abs(place.z), 1.2), 2.6)
        let rays = points.map { point -> (from: SIMD3<Double>, to: SIMD3<Double>) in
            let ground = SIMD3(point.court.x, point.court.y, 0) - place
            let ray = SIMD3((point.place.x - size.x / 2) / focal, (point.place.y - size.y / 2) / focal, 1)
            return (ground / ground.length, ray / ray.length)
        }
        return CourtCamera(focal: focal, rotation: Matrix3(turning: rays), place: place)
    }

    private func moved(_ camera: CourtCamera, _ step: [Double]) -> CourtCamera {
        CourtCamera(focal: camera.focal * exp(step[6]), rotation: Matrix3(turning: [step[0], step[1], step[2]]) * camera.rotation,
                    place: camera.place + [step[3], step[4], step[5]])
    }

    /// Pixels at every point; then the price of leaving the focal length of the lens and the usual height of a phone.
    private func misses(_ camera: CourtCamera) -> [Double]? {
        let drawing = camera.drawing(size: size)
        var misses: [Double] = []
        for point in points {
            let (place, depth) = drawing.project(point.court)
            guard depth > 1e-9 else { return nil }
            misses += [place.x - point.place.x, place.y - point.place.y]
        }
        let price = Double(points.count).squareRoot()
        return misses + [price * 50 * log(camera.focal / focal), price * (abs(camera.place.z) - 1.7) / 0.15]
    }

    private func dot(_ a: [Double], _ b: [Double]) -> Double { zip(a, b).reduce(0) { $0 + $1.0 * $1.1 } }
}

private extension Matrix3 {
    /// The turn that brings the `from` directions closest to the `to` directions, least squares (Horn's quaternion method).
    init(turning pairs: [(from: SIMD3<Double>, to: SIMD3<Double>)]) {
        var s = Matrix3(x: .zero, y: .zero, z: .zero)
        for (a, b) in pairs { s.x += a * b.x; s.y += a * b.y; s.z += a * b.z }
        let trace = s.x.x + s.y.y + s.z.z, shift = Double(pairs.count) - trace
        var n = [SIMD4(2 * trace, s.z.y - s.y.z, s.x.z - s.z.x, s.y.x - s.x.y),
                 SIMD4(s.z.y - s.y.z, 2 * s.x.x, s.y.x + s.x.y, s.x.z + s.z.x),
                 SIMD4(s.x.z - s.z.x, s.y.x + s.x.y, 2 * s.y.y, s.z.y + s.y.z),
                 SIMD4(s.y.x - s.x.y, s.x.z + s.z.x, s.z.y + s.y.z, 2 * s.z.z)]
        for i in 0..<4 { n[i][i] += shift }
        // Squaring over and over leaves only the direction of the largest eigenvalue: the quaternion sought, in every row.
        for _ in 0..<40 {
            let size = n.map { $0.dot($0) }.reduce(0, +).squareRoot()
            n = n.map { row in (0..<4).reduce(SIMD4.zero) { $0 + n[$1] * (row[$1] / (size * size)) } }
        }
        let q = n.max { $0.dot($0) < $1.dot($1) } ?? [1, 0, 0, 0]
        let axis = SIMD3(q.y, q.z, q.w)
        self.init(turning: axis * (2 * atan2(axis.length, q.x) / max(axis.length, 1e-12)))
    }
}
