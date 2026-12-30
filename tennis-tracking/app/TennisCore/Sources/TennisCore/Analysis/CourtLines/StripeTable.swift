/// For every point of the lines and every offset along its normal: how much a stripe as wide as the paint stands out there.
struct StripeTable {
    /// Pixels.
    let reach, step: Double
    let columns: Int
    /// Row by row, a row for each point.
    private(set) var values: [Double]

    /// Grey levels between the stripe and the ground that count as a sure line.
    private static let full = 14.0

    /// Grey levels by which the stripe is lighter than both its sides.
    init(_ picture: GrayPicture, _ points: [LinePoint], reach: Double, step: Double) {
        self.reach = reach; self.step = step
        columns = Int((2 * reach / step).rounded()) + 1
        values = []
        values.reserveCapacity(points.count * columns)
        let widths = points.map { min(max($0.paint, 1.5), 24) }
        let start = -reach - ((widths.max() ?? 0) * 1.25 + 4).rounded(.up)
        picture.pixels.withUnsafeBufferPointer { pixels in
            let grid = PixelGrid(pixels: pixels, picture)
            for (point, width) in zip(points, widths) {
                let profile = StripeProfile(grid, point, from: start, step: step)
                for column in 0..<columns {
                    let offset = -reach + Double(column) * step
                    let place = point.place + point.normal * offset
                    values.append(grid.isInside(place) ? profile.contrast(at: offset, width: width) : 0)
                }
            }
        }
    }

    func offset(_ column: Int) -> Double { -reach + Double(column) * step }

    /// 0: no stripe, 1: surely one.
    var certainty: StripeTable {
        var table = self
        table.values = values.map { min(max($0 / Self.full, 0), 1) }
        return table
    }

    /// Lets a stripe also count for its neighbours, by `fade` less for each step away.
    func widened(by steps: Int, fade: Double) -> StripeTable {
        var table = self
        values.withUnsafeBufferPointer { values in
            table.values.withUnsafeMutableBufferPointer { wide in
                for row in stride(from: 0, to: values.count, by: columns) {
                    for column in 0..<columns {
                        var best = values[row + column]
                        for away in 1...steps {
                            let share = 1 - fade * Double(away)
                            if column >= away { best = max(best, values[row + column - away] * share) }
                            if column + away < columns { best = max(best, values[row + column + away] * share) }
                        }
                        wide[row + column] = best
                    }
                }
            }
        }
        return table
    }
}

/// Reads between the pixels.
private struct PixelGrid {
    let pixels: UnsafeBufferPointer<UInt8>
    let width: Int
    let size: SIMD2<Double>

    init(pixels: UnsafeBufferPointer<UInt8>, _ picture: GrayPicture) {
        self.pixels = pixels; width = picture.width; size = picture.size
    }

    func isInside(_ place: SIMD2<Double>) -> Bool {
        place.x >= 2 && place.x <= size.x - 3 && place.y >= 2 && place.y <= size.y - 3
    }

    func level(_ px: Double, _ py: Double) -> Double {
        let x = min(max(px, 0), size.x - 1.001), y = min(max(py, 0), size.y - 1.001)
        let column = Int(x), row = Int(y)
        let fx = x - Double(column), fy = y - Double(row)
        let i = row * width + column
        let above = Double(pixels[i]) * (1 - fx) + Double(pixels[i + 1]) * fx
        let below = Double(pixels[i + width]) * (1 - fx) + Double(pixels[i + width + 1]) * fx
        return above * (1 - fy) + below * fy
    }
}

/// Grey levels across a line at one of its points, kept as running sums so that the mean of any stretch is two look-ups.
private struct StripeProfile {
    private let sums: [Double]
    private let start, step: Double

    init(_ grid: PixelGrid, _ point: LinePoint, from start: Double, step: Double) {
        self.start = start; self.step = step
        let count = Int((-2 * start / step).rounded()) + 1
        var sums = [0.0], total = 0.0
        sums.reserveCapacity(count + 1)
        for i in 0..<count {
            let place = point.place + point.normal * (start + Double(i) * step)
            for along in [-4.0, 0, 4] { total += grid.level(place.x + point.tangent.x * along, place.y + point.tangent.y * along) / 3 }
            sums.append(total * step)
        }
        self.sums = sums
    }

    func contrast(at offset: Double, width: Double) -> Double {
        let half = width / 2, gap = 1 + 0.25 * width, side = max(2, 0.5 * width)
        let before = mean(offset - half - gap - side, offset - half - gap)
        let after = mean(offset + half + gap, offset + half + gap + side)
        return mean(offset - half, offset + half) - max(before, after)
    }

    private func mean(_ from: Double, _ to: Double) -> Double { (sum(upTo: to) - sum(upTo: from)) / (to - from) }

    private func sum(upTo offset: Double) -> Double {
        let place = min(max((offset - start) / step + 0.5, 0), Double(sums.count) - 1.001)
        let i = Int(place)
        return sums[i] + (sums[i + 1] - sums[i]) * (place - Double(i))
    }
}
