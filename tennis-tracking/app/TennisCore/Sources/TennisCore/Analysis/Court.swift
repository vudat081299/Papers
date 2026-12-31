import Foundation

/// Metres. Origin at a corner of the doubles court, `x` along the court, `y` across it.
public enum Court {
    public static let length = TennisConfig.courtLength
    public static let width = TennisConfig.courtWidth
    static let singlesInset = 1.372
    /// From the baseline.
    public static let serviceLine = 5.485
    static let farService = 18.285
    private static let net = 11.885

    public static let points: [(name: String, position: Point2)] = {
        let doubles = [("left_doubles", 0.0), ("right_doubles", width)]
        let singles = [("left_singles", singlesInset), ("right_singles", width - singlesInset)]
        let center = [("center", width / 2)]
        let rows: [(String, Double, [(String, Double)])] = [
            ("near_base", 0, doubles + singles + center),
            ("near_service", serviceLine, singles + center),
            ("net", net, doubles + singles + center),
            ("far_service", farService, singles + center),
            ("far_base", length, doubles + singles + center)
        ]
        return rows.flatMap { row in
            row.2.sorted { $0.1 < $1.1 }.map { (name: row.0 + "_" + $0.0, position: Point2(x: row.1, y: $0.1)) }
        }
    }()

    public static let lines: [(Point2, Point2)] = {
        func line(_ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double) -> (Point2, Point2) {
            (Point2(x: x1, y: y1), Point2(x: x2, y: y2))
        }
        let left = singlesInset
        let right = width - singlesInset
        return [line(0, 0, 0, width), line(length, 0, length, width), line(0, 0, length, 0), line(0, width, length, width),
                line(0, left, length, left), line(0, right, length, right),
                line(serviceLine, left, serviceLine, right), line(farService, left, farService, right),
                line(serviceLine, width / 2, farService, width / 2), line(net, 0, net, width)]
    }()

    /// The half with `near_` in the names of its crossings, up to the net.
    public static let nearLines: [(Point2, Point2)] = lines.filter { min($0.0.x, $0.1.x) <= net }.map { from, to in
        (from, Point2(x: min(to.x, net), y: to.y))
    }

    /// Beyond the net one pixel is many centimetres, so a player who stands still seems to run.
    public static func isFar(x: Double) -> Bool { x > net }

    /// Distance behind the nearer baseline; negative inside the court.
    public static func depth(x: Double) -> Double { max(-x, x - length) }

    /// Turns a point of the far end around, so both ends land on the same half.
    public static func fold(_ point: Point2) -> Point2 {
        point.x <= length / 2 ? point : Point2(x: length - point.x, y: width - point.y)
    }

    public static func position(named name: String) -> Point2? { points.first { $0.name == name }?.position }
}

/// Image → court, valid only for points on the ground.
public struct Homography: Equatable, Sendable {
    /// Nine numbers, row by row, scaled so that the last one is 1.
    public let m: [Double]
    let inverse: [Double]

    /// `nil` when the matrix is not 3 × 3 or cannot be inverted.
    public init?(m: [Double]) {
        guard m.count == 9, m.allSatisfy(\.isFinite) else { return nil }
        let scale = abs(m[8]) > 1e-15 ? m[8] : 1
        let scaled = m.map { $0 / scale }
        guard let inverse = Self.invert(scaled) else { return nil }
        self.m = scaled
        self.inverse = inverse
    }

    /// Direct linear transform on Hartley-normalised points. `nil` below four points or when they do not fix the map
    /// (for example, all on one line).
    public static func fit(image: [Point2], court: [Point2]) -> Homography? {
        guard image.count == court.count, image.count >= TennisConfig.homographyMinPoints,
              let from = Normaliser(image), let to = Normaliser(court) else { return nil }
        var rows: [[Double]] = []
        for (p, q) in zip(image, court) {
            let (x, y) = from.apply(p)
            let (u, v) = to.apply(q)
            rows.append([-x, -y, -1, 0, 0, 0, u * x, u * y, u])
            rows.append([0, 0, 0, -x, -y, -1, v * x, v * y, v])
        }
        // Three points on a line leave a singular matrix that squashes the court onto a line.
        guard let h = nullVector(rows), abs(determinant(h)) > 1e-9 else { return nil }
        return Homography(m: multiply(to.inverseMatrix, multiply(h, from.matrix)))
    }

    public func toCourt(_ point: Point2) -> Point2 { Self.apply(m, point) }
    public func toImage(_ point: Point2) -> Point2 { Self.apply(inverse, point) }

    /// Whether a ground point is in front of the camera. Points behind it also get image coordinates, which are meaningless.
    /// Says nothing about the borders of the picture.
    public func isInFront(court point: Point2) -> Bool { orientation * (inverse[6] * point.x + inverse[7] * point.y + inverse[8]) > 0 }

    /// Whether an image point is on the ground side of the horizon, so that `toCourt` means something.
    public func isBelowHorizon(image point: Point2) -> Bool { orientation * (m[6] * point.x + m[7] * point.y + m[8]) > 0 }

    /// A homography is known up to a factor, so the sign of its last coordinate alone says nothing. For a camera above the
    /// court, with `x`, `y` and the image axes as in SPEC, that coordinate is positive in front once the determinant is.
    var orientation: Double { Self.determinant(m) > 0 ? 1 : -1 }

    /// Root mean square distance on the court, for `CalibrationRecord.rmsM`.
    public func rms(image: [Point2], court: [Point2]) -> Double {
        let squares = zip(image, court).map { pair -> Double in
            let d = toCourt(pair.0).distance(to: pair.1)
            return d * d
        }
        return Stats.mean(squares).squareRoot()
    }

    private struct Normaliser {
        let cx, cy, scale: Double

        init?(_ points: [Point2]) {
            let cx = Stats.mean(points.map(\.x))
            let cy = Stats.mean(points.map(\.y))
            let spread = Stats.mean(points.map { $0.distance(to: Point2(x: cx, y: cy)) })
            guard spread > 0, spread.isFinite else { return nil }
            self.cx = cx; self.cy = cy; scale = 2.0.squareRoot() / spread
        }

        func apply(_ p: Point2) -> (Double, Double) { ((p.x - cx) * scale, (p.y - cy) * scale) }
        var matrix: [Double] { [scale, 0, -scale * cx, 0, scale, -scale * cy, 0, 0, 1] }
        var inverseMatrix: [Double] { [1 / scale, 0, cx, 0, 1 / scale, cy, 0, 0, 1] }
    }

    private static func apply(_ m: [Double], _ p: Point2) -> Point2 {
        let w = m[6] * p.x + m[7] * p.y + m[8]
        return Point2(x: (m[0] * p.x + m[1] * p.y + m[2]) / w, y: (m[3] * p.x + m[4] * p.y + m[5]) / w)
    }

    private static func multiply(_ a: [Double], _ b: [Double]) -> [Double] {
        var result = [Double](repeating: 0, count: 9)
        for row in 0..<3 {
            for column in 0..<3 {
                for k in 0..<3 { result[row * 3 + column] += a[row * 3 + k] * b[k * 3 + column] }
            }
        }
        return result
    }

    private static func invert(_ m: [Double]) -> [Double]? {
        func minor(_ a: Int, _ b: Int, _ c: Int, _ d: Int) -> Double { m[a] * m[b] - m[c] * m[d] }
        let c: [Double] = [minor(4, 8, 5, 7), minor(2, 7, 1, 8), minor(1, 5, 2, 4),
                           minor(5, 6, 3, 8), minor(0, 8, 2, 6), minor(2, 3, 0, 5),
                           minor(3, 7, 4, 6), minor(1, 6, 0, 7), minor(0, 4, 1, 3)]
        let determinant = m[0] * c[0] + m[1] * c[3] + m[2] * c[6]
        guard determinant != 0, determinant.isFinite else { return nil }
        return c.map { $0 / determinant }
    }

    private static func determinant(_ m: [Double]) -> Double {
        let first = m[0] * (m[4] * m[8] - m[5] * m[7])
        let second = m[1] * (m[3] * m[8] - m[5] * m[6])
        let third = m[2] * (m[3] * m[7] - m[4] * m[6])
        return first - second + third
    }

    /// Right singular vector of the smallest singular value, by one-sided Jacobi rotations.
    private static func nullVector(_ rows: [[Double]]) -> [Double]? {
        let size = 9
        var columns = (0..<size).map { c in rows.map { $0[c] } }
        var v = (0..<size).map { c in (0..<size).map { $0 == c ? 1.0 : 0.0 } }
        func dot(_ a: [Double], _ b: [Double]) -> Double { zip(a, b).reduce(0) { $0 + $1.0 * $1.1 } }
        for _ in 0..<60 {
            var largest = 0.0
            for i in 0..<(size - 1) {
                for j in (i + 1)..<size {
                    let alpha = dot(columns[i], columns[i])
                    let beta = dot(columns[j], columns[j])
                    let gamma = dot(columns[i], columns[j])
                    let scale = (alpha * beta).squareRoot()
                    // Columns that are already rounding noise never become orthogonal; leave them.
                    guard scale > 1e-28, abs(gamma) > 1e-15 * scale else { continue }
                    largest = max(largest, abs(gamma) / scale)
                    let zeta = (beta - alpha) / (2 * gamma)
                    let t = (zeta < 0 ? -1.0 : 1.0) / (abs(zeta) + (1 + zeta * zeta).squareRoot())
                    let c = 1 / (1 + t * t).squareRoot()
                    let s = c * t
                    for k in columns[i].indices {
                        let x = columns[i][k]
                        columns[i][k] = c * x - s * columns[j][k]
                        columns[j][k] = s * x + c * columns[j][k]
                    }
                    for k in 0..<size {
                        let x = v[i][k]
                        v[i][k] = c * x - s * v[j][k]
                        v[j][k] = s * x + c * v[j][k]
                    }
                }
            }
            if largest < 1e-14 { break }
        }
        let norms = columns.map { dot($0, $0).squareRoot() }
        let order = norms.indices.sorted { norms[$0] < norms[$1] }
        // Two vanishing singular values: more than one map fits the points.
        guard norms[order[1]] > 1e-9 * norms[order[size - 1]] else { return nil }
        return v[order[0]]
    }
}
