/// Where the ground of the court lies in the picture: metres (x, y, 1) to pixels, times a depth that is positive in front of
/// the camera. The inverse of a `Homography`, with a sign that means something.
struct CourtDrawing: Equatable, Sendable {
    let matrix: Matrix3

    init(_ matrix: Matrix3) { self.matrix = matrix.scaledToOne }

    init(_ lines: Homography) { self.init(Matrix3(rows: lines.inverse.map { $0 * lines.orientation })) }

    var lines: Homography? { Homography(m: matrix.inverse.rows) }

    func project(_ point: SIMD2<Double>) -> (place: SIMD2<Double>, depth: Double) { Self.project(matrix, point) }

    /// The furthest any visible ground around the player's baseline is from where `other` puts it, metres.
    /// `nil` when hardly any of it is in the picture.
    func shift(to other: CourtDrawing, size: SIMD2<Double>) -> Double? {
        let back = other.matrix.inverse
        let shifts = Self.playersGround.compactMap { point -> Double? in
            let (place, depth) = project(point)
            guard depth > 0, place.x >= 0, place.x < size.x, place.y >= 0, place.y < size.y else { return nil }
            let distance = (Self.project(back, place).place - point).length
            return distance < Self.unreadable ? distance : Self.unreadable
        }
        return shifts.count < 5 ? nil : shifts.max()
    }

    /// Metres, for ground that the other drawing puts at the horizon.
    private static let unreadable = 99.0
    /// 2 m behind the baseline to 4 m inside, the whole width.
    private static let playersGround = ground(from: -2, to: 4, rows: 13, columns: 9)

    /// Points spread evenly over the whole width, from one distance behind the baseline to another.
    static func ground(from: Double, to: Double, rows: Int, columns: Int) -> [SIMD2<Double>] {
        let down = (to - from) / Double(rows - 1), across = Court.width / Double(columns - 1)
        return (0..<rows).flatMap { row -> [SIMD2<Double>] in
            let x = from + Double(row) * down
            return (0..<columns).map { column in SIMD2(x, Double(column) * across) }
        }
    }

    private static func project(_ m: Matrix3, _ point: SIMD2<Double>) -> (place: SIMD2<Double>, depth: Double) {
        let q = m * [point.x, point.y, 1]
        return ([q.x / q.z, q.y / q.z], q.z)
    }
}
