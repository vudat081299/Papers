/// A place on a painted line, as a drawing shows it.
struct LinePoint {
    /// Pixels.
    let place, normal, tangent: SIMD2<Double>
    /// Width of the paint, pixels.
    let paint: Double
    /// Index in `PaintedLines.all`.
    let line: Int
    /// Metres.
    let court: SIMD2<Double>
}

enum PaintedLines {
    /// The middle of the paint. The rules measure the court to its outside.
    struct Line { let from, to: SIMD2<Double>; let paint: Double }

    /// The player's own baseline comes first.
    static let all: [Line] = {
        let (base, side) = (0.08, 0.05)
        let (length, width) = (Court.length, Court.width)
        let (left, right) = (Court.singlesInset, Court.width - Court.singlesInset)
        let (near, far) = (Court.serviceLine, Court.farService)
        func across(_ x: Double, _ from: Double, _ to: Double, _ paint: Double) -> Line { Line(from: [x, from], to: [x, to], paint: paint) }
        func along(_ y: Double, _ from: Double, _ to: Double) -> Line { Line(from: [from, y], to: [to, y], paint: side) }
        return [across(base / 2, 0, width, base), across(length - base / 2, 0, width, base),
                across(near + side / 2, left, right, side), across(far - side / 2, left, right, side),
                along(side / 2, 0, length), along(width - side / 2, 0, length),
                along(left + side / 2, 0, length), along(right - side / 2, 0, length),
                along(width / 2, near, far)]
    }()

    /// Pixels between two points of a line, and the most points on one.
    private static let spacing = 14.0, most = 60.0
    /// Pixels. A shorter piece says little about where the line runs.
    private static let shortest = 40.0
    private static let pieces = 400

    /// Points spread evenly, in pixels, over every line inside the picture. A negative `margin` also takes lines just outside it.
    static func points(on drawing: CourtDrawing, size: SIMD2<Double>, margin: Double = 4) -> [LinePoint] {
        all.indices.flatMap { points(on: drawing, line: $0, size: size, margin: margin) }
    }

    /// Lines that weigh by their number of points would let the long ones drown the short ones.
    static func fairWeights(_ points: [LinePoint]) -> [Double] {
        var counts = [Double](repeating: 0, count: all.count)
        for point in points { counts[point.line] += 1 }
        return points.map { 1 / counts[$0.line].squareRoot() }
    }

    private static func points(on drawing: CourtDrawing, line index: Int, size: SIMD2<Double>, margin: Double) -> [LinePoint] {
        let line = all[index]
        let whole = line.to - line.from
        let steps = (0...pieces).map { drawing.project(line.from + whole * (Double($0) / Double(pieces))) }
        let visible = steps.indices.filter { i in
            let (place, depth) = steps[i]
            return depth > 1e-9 && place.x > margin && place.x < size.x - 1 - margin && place.y > margin && place.y < size.y - 1 - margin
        }
        guard let first = visible.first, let last = visible.last, first < last else { return [] }
        var run = [0.0]
        for i in first..<last { run.append(run[run.count - 1] + (steps[i + 1].place - steps[i].place).length) }
        let length = run[run.count - 1]
        guard length >= shortest, length < 1e5 else { return [] }

        let count = Int(min(most, max(4, length / spacing)))
        let direction = whole / whole.length
        let half = SIMD2(-direction.y, direction.x) * (line.paint / 2)
        var piece = 0
        return (0..<count).map { i in
            let target = (Double(i) + 0.5) / Double(count) * length
            while piece + 2 < run.count, run[piece + 1] <= target { piece += 1 }
            let part = Double(first + piece) + (target - run[piece]) / (run[piece + 1] - run[piece])
            let court = line.from + whole * (part / Double(pieces))
            let place = drawing.project(court).place
            let ahead = drawing.project(court + direction * 0.05).place - place
            let tangent = ahead / max(ahead.length, 1e-12)
            let normal = SIMD2(-tangent.y, tangent.x)
            let paint = abs((drawing.project(court + half).place - drawing.project(court - half).place).dot(normal))
            return LinePoint(place: place, normal: normal, tangent: tangent, paint: paint, line: index, court: court)
        }
    }
}
