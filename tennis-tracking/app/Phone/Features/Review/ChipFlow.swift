import SwiftUI

/// Chips in rows, as many in a row as fit.
struct ChipFlow: Layout {
    var spacing: CGFloat = Space.s

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout Void) -> CGSize {
        let limit = proposal.width ?? .infinity
        let sizes = measure(subviews, within: limit)
        let places = ChipRows.places(sizes, within: limit, spacing: spacing)
        let width = zip(places, sizes).map { $0.x + $1.width }.max() ?? 0
        let height = zip(places, sizes).map { $0.y + $1.height }.max() ?? 0
        return CGSize(width: min(width, limit), height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout Void) {
        let sizes = measure(subviews, within: bounds.width)
        let places = ChipRows.places(sizes, within: bounds.width, spacing: spacing)
        for (subview, (place, size)) in zip(subviews, zip(places, sizes)) {
            subview.place(at: CGPoint(x: bounds.minX + place.x, y: bounds.minY + place.y), anchor: .topLeading, proposal: ProposedViewSize(size))
        }
    }

    /// One line each; only a chip wider than the whole row breaks its text.
    private func measure(_ subviews: Subviews, within width: CGFloat) -> [CGSize] {
        subviews.map { subview in
            let size = subview.sizeThatFits(.unspecified)
            return size.width <= width ? size : subview.sizeThatFits(ProposedViewSize(width: width, height: nil))
        }
    }
}
