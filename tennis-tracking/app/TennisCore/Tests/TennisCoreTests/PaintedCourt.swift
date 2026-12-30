import Foundation
@testable import TennisCore

/// Draws a court by the rule of `fixtures/court-lines.json` (SPEC section 6): plain colours, shade, one dark box, a fixed grain.
struct PaintedCourt: Decodable {
    let h: [Double]
    var ground, paint, outside, shadow: Double?
    /// Left, top, right, bottom.
    var player: [Int]?
    var lines: Bool?

    func picture(width: Int, height: Int) -> GrayPicture? {
        let back = Matrix3(rows: h).inverse
        let below = back * [Double(width) / 2, Double(height) - 1, 1]
        var pixels: [UInt8] = []
        for y in 0..<height {
            for x in 0..<width {
                var total = 0.0
                for dy in [-0.25, 0.25] {
                    for dx in [-0.25, 0.25] {
                        let q = back * [Double(x) + dx, Double(y) + dy, 1]
                        total += q.z * below.z <= 0 ? 60 : level(q.x / q.z, q.y / q.z)
                    }
                }
                let grain = Double((x * 73 + y * 151 + x * y * 7) % 11 - 5)
                let grey = isPlayer(x, y) ? 40 : total / 4
                pixels.append(UInt8(min(max((grey + grain + 0.5).rounded(.down), 0), 255)))
            }
        }
        return GrayPicture(width: width, height: height, pixels: pixels)
    }

    private func isPlayer(_ x: Int, _ y: Int) -> Bool {
        guard let player else { return false }
        return x >= player[0] && y >= player[1] && x < player[2] && y < player[3]
    }

    private func level(_ u: Double, _ v: Double) -> Double {
        let band = ((u + 0.7 * v) / 1.5).rounded(.down)
        let light = band - 3 * (band / 3).rounded(.down) == 0 ? 1 - (shadow ?? 0) : 1
        if lines ?? true, PaintedLines.all.contains(where: { $0.covers(u, v) }) { return (paint ?? 205) * light }
        let isCourt = u >= 0 && u <= Court.length && v >= 0 && v <= Court.width
        return (isCourt ? ground ?? 110 : outside ?? 90) * light
    }
}

private extension PaintedLines.Line {
    func covers(_ u: Double, _ v: Double) -> Bool {
        let half = paint / 2
        return from.x == to.x ? abs(u - from.x) <= half && v >= from.y && v <= to.y
            : abs(v - from.y) <= half && u >= from.x && u <= to.x
    }
}
