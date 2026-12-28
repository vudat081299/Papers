import SwiftUI

/// Lines one below the other in the middle of a circle. Each may be as wide as the circle is where it stands, so near the edge a line
/// gets smaller instead of running into the ring. A line with a negative layout priority takes the height the others leave.
struct DialColumn: Layout {
    /// Between the edge and the circle, as a share of the width. `nil`: no circle, every line may use the whole width.
    var margin: CGFloat?

    private struct Line {
        let proposal: ProposedViewSize
        let size: CGSize
    }

    private let spacing: CGFloat = 3
    /// The first and the last line stay this far away from the top and the bottom of the circle, where it has no width.
    private let usableHeight: CGFloat = 0.92
    /// The corners of a line are empty: letters are lower than their line, buttons are round.
    private let emptyCorner: CGFloat = 0.3

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout Void) -> CGSize {
        let room = proposal.replacingUnspecifiedDimensions(by: CGSize(width: 150, height: 150))
        guard margin != nil else { return room }
        let side = min(room.width, room.height)
        return CGSize(width: side, height: side)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout Void) {
        let lines = fit(subviews, in: bounds.size)
        var top = bounds.midY - height(lines) / 2
        for (subview, line) in zip(subviews, lines) {
            subview.place(at: CGPoint(x: bounds.midX, y: top), anchor: .top, proposal: line.proposal)
            top += line.size.height + spacing
        }
    }

    private func fit(_ subviews: Subviews, in size: CGSize) -> [Line] {
        guard let margin else {
            return measure(subviews, widths: subviews.map { _ in size.width }, height: size.height)
        }
        let radius = max(1, size.width * (0.5 - margin))
        let height = 2 * radius * usableHeight
        var lines = measure(subviews, widths: subviews.map { _ in 2 * radius }, height: height)
        // A narrower line is also lower, which moves the others and changes their widths. Three rounds are enough to settle.
        for _ in 0..<3 { lines = measure(subviews, widths: widths(lines, radius: radius), height: height) }
        return lines
    }

    private func measure(_ subviews: Subviews, widths: [CGFloat], height room: CGFloat) -> [Line] {
        let free = room - spacing * CGFloat(max(0, subviews.count - 1))
        let wished = zip(subviews, widths).map { subview, width -> CGFloat in
            subview.priority < 0 ? 0 : subview.sizeThatFits(ProposedViewSize(width: width, height: nil)).height
        }
        let taken = wished.reduce(0, +)
        let shrink = min(1, free / max(1, taken))
        return zip(zip(subviews, widths), wished).map { pair, height in
            let (subview, width) = pair
            var proposal = ProposedViewSize(width: width, height: shrink < 1 ? height * shrink : nil)
            if subview.priority < 0 { proposal.height = max(0, free - taken) }
            return Line(proposal: proposal, size: subview.sizeThatFits(proposal))
        }
    }

    private func widths(_ lines: [Line], radius: CGFloat) -> [CGFloat] {
        var top = -height(lines) / 2
        return lines.map { line in
            let bottom = top + line.size.height
            let corner = line.size.height * emptyCorner
            let farthest = min(radius, max(abs(top + corner), abs(bottom - corner)))
            top = bottom + spacing
            return max(1, 2 * (radius * radius - farthest * farthest).squareRoot())
        }
    }

    private func height(_ lines: [Line]) -> CGFloat {
        lines.reduce(0) { $0 + $1.size.height } + spacing * CGFloat(max(0, lines.count - 1))
    }
}
