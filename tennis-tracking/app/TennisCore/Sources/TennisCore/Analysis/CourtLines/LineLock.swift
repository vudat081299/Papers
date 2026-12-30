/// Pulls a drawing onto the stripes that lie nearest to its lines, again and again over a smaller window.
struct LineLock {
    let picture: GrayPicture

    /// Pixels to each side.
    static let windows = [24.0, 16, 10, 6, 4, 3, 3]
    /// Price of each of the 8 numbers of a shift: lines without a stripe must not let the drawing bend freely.
    private static let stiffness = [1, 1, 0.2, 1, 1, 0.2, 3, 3].map { $0 * DrawingShift.unit * DrawingShift.unit * 2e-5 }
    private static let fewestMatches = 8

    private struct Match { var offset = 0.0, weight = 0.0 }

    func pull(_ drawing: CourtDrawing, windows: [Double] = windows) -> CourtDrawing {
        var drawing = drawing
        for reach in windows {
            let points = PaintedLines.points(on: drawing, size: picture.size)
            let matches = match(points, reach: reach)
            guard matches.filter({ $0.weight > 0 }).count >= Self.fewestMatches, let shift = solve(points, matches) else { return drawing }
            drawing = shift.applied(to: drawing, size: picture.size)
        }
        return drawing
    }

    // MARK: Which stripe belongs to which line

    private func match(_ points: [LinePoint], reach: Double) -> [Match] {
        let contrast = StripeTable(picture, points, reach: reach, step: 0.5)
        let certainty = contrast.certainty
        let votes = reach > 6 ? certainty.widened(by: 2, fade: 0) : certainty
        var matches = [Match](repeating: Match(), count: points.count)
        var first = 0
        while first < points.count {
            let end = points[first...].firstIndex { $0.line != points[first].line } ?? points.count
            if let path = bestPath(votes, rows: first..<end) {
                for row in first..<end {
                    let middle = path.from + (path.to - path.from) * Double(row - first) / Double(end - first - 1)
                    matches[row] = nearestStripe(contrast, certainty, row: row, around: middle)
                }
            }
            first = end
        }
        return zip(matches, PaintedLines.fairWeights(points)).map { Match(offset: $0.offset, weight: $0.weight * $1) }
    }

    /// The straight path across the rows of one line that meets the most stripe; a line may shift and turn a little, not bend.
    private func bestPath(_ table: StripeTable, rows: Range<Int>) -> (from: Double, to: Double)? {
        let reach = table.reach, ends = (0..<25).map { -reach + Double($0) * reach / 12 }
        var best: (from: Double, to: Double)?, most = 0.2
        table.values.withUnsafeBufferPointer { values in
            for to in ends {
                for from in ends {
                    let start = (from + reach) / table.step, slope = (to - from) / table.step / Double(rows.count - 1)
                    var sum = 0.0
                    for i in 0..<rows.count {
                        let column = Int((start + slope * Double(i)).rounded(.toNearestOrEven))
                        sum += values[(rows.lowerBound + i) * table.columns + column]
                    }
                    let vote = sum / Double(rows.count) * (1 - 0.3 * (abs(from) + abs(to)) / (2 * reach))
                    if vote > most { most = vote; best = (from, to) }
                }
            }
        }
        return best
    }

    private func nearestStripe(_ contrast: StripeTable, _ certainty: StripeTable, row: Int, around middle: Double) -> Match {
        let reach = contrast.reach, columns = contrast.columns
        let levels = contrast.values[(row * columns)..<((row + 1) * columns)], sure = certainty.values
        let first = levels.startIndex
        let close = (0..<columns).filter { abs(contrast.offset($0) - middle) <= max(1.5, reach / 10) }
        var peak = 0, highest = -1.0
        for column in close {
            let height = sure[first + column] + 1e-3 * levels[first + column]
            if height > highest { highest = height; peak = column }
        }
        let weight = sure[first + peak]
        guard weight > 0.25 else { return Match() }
        let column = min(max(peak, 1), columns - 2)
        // The top of the parabola through the three levels: finer than one step.
        let (low, mid, high) = (levels[first + column - 1], levels[first + column], levels[first + column + 1])
        let bend = low - 2 * mid + high
        let part = bend < -1e-6 ? min(max(0.5 * (low - high) / bend, -1), 1) : 0
        return Match(offset: contrast.offset(column) + part * contrast.step, weight: weight)
    }

    // MARK: The shift that brings the lines there

    /// Least squares in which a match far from the rest counts for little, so a player or a shadow does not drag the lines.
    private func solve(_ points: [LinePoint], _ matches: [Match]) -> DrawingShift? {
        let used = zip(points, matches).filter { $0.1.weight > 0 }
        let effects = used.map { DrawingShift.effect(on: $0.0, size: picture.size) }
        var numbers = [Double](repeating: 0, count: Self.stiffness.count)
        for _ in 0..<5 {
            let misses = zip(effects, used).map { effect, match in zip(effect, numbers).reduce(0) { $0 + $1.0 * $1.1 } - match.1.offset }
            let usual = max(0.5, 1.5 * Stats.median(misses.map(abs)))
            var left = Self.stiffness.indices.map { i in Self.stiffness.indices.map { $0 == i ? Self.stiffness[i] : 0 } }
            var right = [Double](repeating: 0, count: numbers.count)
            for (i, effect) in effects.enumerated() {
                let weight = used[i].1.weight / (1 + (misses[i] / usual) * (misses[i] / usual))
                for a in effect.indices {
                    right[a] += weight * effect[a] * used[i].1.offset
                    for b in 0...a { left[a][b] += weight * effect[a] * effect[b] }
                }
            }
            guard let solved = Cholesky(lower: left)?.solve(right) else { return nil }
            numbers = solved
        }
        return DrawingShift(numbers: numbers)
    }
}
