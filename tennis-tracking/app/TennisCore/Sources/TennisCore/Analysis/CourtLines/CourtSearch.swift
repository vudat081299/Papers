import Foundation

/// Looks around a rough drawing for others that meet more stripes, as first guesses for `LineLock`.
/// The guesses tried are the same every time.
struct CourtSearch {
    private let start: CourtDrawing
    private let size: SIMD2<Double>
    private let points: [LinePoint]
    private let certainty: StripeTable
    /// Add up to 1.
    private let weights: [Double]

    /// Pixels from the first drawing within which a line is looked for.
    private static let reach = 110.0
    /// Guesses kept of each kind.
    private static let kept = 3

    /// `nil` when no line is near the picture.
    init?(_ picture: GrayPicture, around drawing: CourtDrawing) {
        points = PaintedLines.points(on: drawing, size: picture.size, margin: -Self.reach)
        guard !points.isEmpty else { return nil }
        start = drawing; size = picture.size
        certainty = StripeTable(picture, points, reach: Self.reach, step: 1).certainty
        let fair = PaintedLines.fairWeights(points), total = fair.reduce(0, +)
        weights = fair.map { $0 / total }
    }

    // MARK: Real cameras near the start

    /// How many cameras are tried, and how much wider a stripe counts, in pixels. Each round looks half as far around the best ones.
    private static let rounds: [(tries: Int, wider: Int)] = [(2500, 6), (1000, 4), (800, 3), (500, 1)]
    /// The first round: tilt, pan, roll (radians), place (metres), log of the focal length.
    private static let steps = [0.035, 0.035, 0.015, 0.5, 0.5, 0.12, 0.03]
    private static let parents = 50
    /// Price of leaving the first drawing.
    private static let pull = 0.012
    private static let landmarks: [SIMD2<Double>] = [[1, 1], [1, 9], [10, 1], [10, 9], [22, 2], [22, 9]]

    private struct Guess { var camera: CourtCamera; var away = [Double](repeating: 0, count: 7); var score = 0.0 }

    func cameras(focal: Double) -> [CourtDrawing] {
        var best = [Guess(camera: CourtCamera.behind(start, focal: focal, size: size).camera)]
        for (round, plan) in Self.rounds.enumerated() {
            let table = certainty.widened(by: plan.wider, fade: 0.08)
            let spread = Self.spread(plan.tries)
            let guesses = (0..<plan.tries).map { i -> Guess in
                // The first try is the parent itself.
                let step = i == 0 ? [Double](repeating: 0, count: 7) : spread[i].map { $0 / Double(1 << round) }
                var guess = moved(best[i % best.count], by: step)
                guess.score = votes(for: guess.camera, in: table) - Self.pull * guess.away.reduce(0) { $0 + $1 * $1 } / 7
                return guess
            }
            best = Self.highest(guesses, Self.parents, by: \.score)
        }
        return different(best.map { $0.camera.drawing(size: size) })
    }

    private func moved(_ guess: Guess, by step: [Double]) -> Guess {
        let z = zip(step, Self.steps).map { $0 * $1 }
        let camera = CourtCamera(focal: guess.camera.focal * exp(z[6]), rotation: Matrix3(turning: [z[0], z[1], z[2]]) * guess.camera.rotation,
                                 place: guess.camera.place + [z[3], z[4], z[5]])
        return Guess(camera: camera, away: zip(guess.away, step).map { $0 + $1 })
    }

    /// Share of the visible points that a camera puts on a stripe, read from the table around the first drawing.
    private func votes(for camera: CourtCamera, in table: StripeTable) -> Double {
        let r = camera.rotation, away = r * camera.place
        var hits = 0.0, visible = 0.0
        for (row, point) in points.enumerated() {
            let q = r.x * point.court.x + r.y * point.court.y - away
            guard q.z > 0.2 else { continue }
            let place = SIMD2(q.x / q.z * camera.focal + size.x / 2, q.y / q.z * camera.focal + size.y / 2)
            guard place.x > 3, place.x < size.x - 4, place.y > 3, place.y < size.y - 4 else { continue }
            visible += weights[row]
            hits += weights[row] * value(table, row, (place - point.place).dot(point.normal))
        }
        // Without the added share, a camera that sees next to nothing would win.
        return hits / (visible + 0.12)
    }

    private func value(_ table: StripeTable, _ row: Int, _ offset: Double) -> Double {
        let column = (offset + table.reach).rounded(.toNearestOrEven)
        return column >= 0 && column < Double(table.columns) ? table.values[row * table.columns + Int(column)] : 0
    }

    /// The first drawings that put the landmarks at clearly other pixels than the ones before.
    private func different(_ drawings: [CourtDrawing]) -> [CourtDrawing] {
        var seen: [(drawing: CourtDrawing, places: [SIMD2<Double>])] = []
        for drawing in drawings where seen.count < Self.kept {
            let places = Self.landmarks.map { drawing.project($0).place }
            let isNew = seen.allSatisfy { other in
                Stats.median(zip(places, other.places).flatMap { [abs($0.x - $1.x), abs($0.y - $1.y)] }) > 4
            }
            if isNew { seen.append((drawing, places)) }
        }
        return seen.map(\.drawing)
    }

    /// `count` steps of 7 numbers with mean 0 and variance 1 that fill the space evenly (the R sequence, bent to a triangle).
    private static func spread(_ count: Int) -> [[Double]] {
        let root = (0..<60).reduce(2.0) { g, _ in pow(1 + g, 1.0 / 8) }
        let strides = (1...7).map { pow(root, -Double($0)) }
        return (1...count).map { i in
            strides.map { stride in
                let t = 2 * (0.5 + Double(i) * stride).truncatingRemainder(dividingBy: 1) - 1
                return (t < 0 ? -1 : 1) * (1 - (1 - abs(t)).squareRoot()) * 6.0.squareRoot()
            }
        }
    }

    // MARK: The start slid, turned and zoomed

    private struct Slide { let place: SIMD2<Double>; let turn, zoom: Double; var score = 0.0 }

    func slides() -> [CourtDrawing] {
        let table = certainty.widened(by: 3, fade: 0.08)
        let effects = points.map { DrawingShift.effect(on: $0, size: size) }
        let grid = (-15...15).map { Double($0) * 6 / DrawingShift.unit }
        var best: [Slide] = []
        for turn in (-3...3).map({ Double($0) * 0.012 }) {
            for zoom in [-0.04, 0, 0.04] {
                let fixed = effects.map { ($0[3] - $0[1]) * turn + ($0[0] + $0[4]) * zoom }
                let slides = grid.flatMap { y in grid.map { Slide(place: [$0, y], turn: turn, zoom: zoom) } }.map { slide -> Slide in
                    var slide = slide
                    for row in points.indices {
                        slide.score += weights[row] * value(table, row, effects[row][2] * slide.place.x + effects[row][5] * slide.place.y + fixed[row])
                    }
                    return slide
                }
                best += Self.highest(slides, 8, by: \.score)
            }
        }
        var seen: [Slide] = []
        for slide in Self.highest(best, best.count, by: \.score) where seen.count < Self.kept {
            let isNew = seen.allSatisfy { other in
                let slid = abs(slide.place.x - other.place.x) + abs(slide.place.y - other.place.y)
                return slid + abs(slide.turn - other.turn) + abs(slide.zoom - other.zoom) > 15 / DrawingShift.unit
            }
            if isNew { seen.append(slide) }
        }
        return seen.map { DrawingShift(slide: $0.place, turn: $0.turn, zoom: $0.zoom).applied(to: start, size: size) }
    }

    /// Best first; equal ones stay in order, so the answer is the same on every machine.
    private static func highest<T>(_ items: [T], _ count: Int, by score: KeyPath<T, Double>) -> [T] {
        let values = items.map { $0[keyPath: score] }
        return items.indices.sorted { values[$0] != values[$1] ? values[$0] > values[$1] : $0 < $1 }.prefix(count).map { items[$0] }
    }
}
