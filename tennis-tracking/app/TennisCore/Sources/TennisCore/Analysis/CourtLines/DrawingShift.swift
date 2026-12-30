/// A small change of a drawing by the 8 numbers of a plane map, all of a similar size.
struct DrawingShift {
    /// Pixels that count as one.
    static let unit = 960.0

    var numbers: [Double]

    /// A slide in units, a turn in radians and a zoom as a share.
    init(slide: SIMD2<Double>, turn: Double, zoom: Double) { numbers = [zoom, -turn, slide.x, turn, zoom, slide.y, 0, 0] }

    init(numbers: [Double]) { self.numbers = numbers }

    /// Pixels by which each of the 8 numbers moves the line at this point along its normal.
    static func effect(on point: LinePoint, size: SIMD2<Double>) -> [Double] {
        let p = (point.place - size / 2) / unit, n = point.normal
        let m = n.dot(p)
        return [n.x * p.x, n.x * p.y, n.x, n.y * p.x, n.y * p.y, n.y, -m * p.x, -m * p.y].map { $0 * unit }
    }

    func applied(to drawing: CourtDrawing, size: SIMD2<Double>) -> CourtDrawing {
        let e = numbers, center = size / 2
        let toUnits = Matrix3(rows: [1 / Self.unit, 0, -center.x / Self.unit, 0, 1 / Self.unit, -center.y / Self.unit, 0, 0, 1])
        let change = Matrix3(rows: [1 + e[0], e[1], e[2], e[3], 1 + e[4], e[5], e[6], e[7], 1])
        return CourtDrawing(toUnits.inverse * change * toUnits * drawing.matrix)
    }
}
