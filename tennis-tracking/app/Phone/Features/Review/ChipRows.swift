import CoreGraphics

enum ChipRows {
    /// Where each chip goes. The chips are 44 points high with air inside, so the rows need none between them.
    static func places(_ sizes: [CGSize], within width: CGFloat, spacing: CGFloat) -> [CGPoint] {
        var (x, y, row): (CGFloat, CGFloat, CGFloat) = (0, 0, 0)
        return sizes.map { size in
            if x > 0, x + size.width > width {
                x = 0
                y += row
                row = 0
            }
            defer {
                x += size.width + spacing
                row = max(row, size.height)
            }
            return CGPoint(x: x, y: y)
        }
    }
}
