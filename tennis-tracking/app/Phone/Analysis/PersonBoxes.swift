import CoreGraphics
import Foundation

/// Where to look for people in a picture, and which of the boxes found there are whole people. No image library needed.
enum PersonBoxes {
    /// One box per person, in pixels of the whole picture. `find` returns the boxes in one region.
    ///
    /// The feet tell where a person stands. A box that ends where its region ends, inside the picture, has them cut off:
    /// a person five metres away then seems to stand a metre further back. Whoever was seen only so gets a region of their own.
    static func people(in size: CGSize, regions: [CGRect], find: (CGRect) throws -> [CGRect]) rethrows -> [CGRect] {
        var (whole, cut) = ([CGRect](), [CGRect]())
        for region in regions {
            for box in try find(region) { if isCut(box, by: region, in: size) { cut.append(box) } else { whole.append(box) } }
        }
        for box in withoutDuplicates(cut) where !isCopy(box, of: whole) {
            let region = area(box, times: 3.2, in: size)
            whole += try find(region).filter { !isCut($0, by: region, in: size) }
        }
        return withoutDuplicates(whole)
    }

    /// Whether the picture shows where this person stands. The feet of somebody close to the phone, as at the net, lie below it.
    static func showsFeet(_ box: CGRect, in size: CGSize) -> Bool { box.maxY <= size.height * 0.99 }

    private static func isCut(_ box: CGRect, by region: CGRect, in size: CGSize) -> Bool {
        let (dx, dy) = (edgeShare * region.width, edgeShare * region.height)
        return (region.maxY < size.height && box.maxY > region.maxY - dy)
            || (region.minX > 0 && box.minX < region.minX + dx) || (region.maxX < size.width && box.maxX > region.maxX - dx)
    }

    /// Vision puts the edge of a cut-off person up to 2% of the region off the edge of the region.
    private static let edgeShare: CGFloat = 0.02

    /// The same person seen in two overlapping regions.
    private static func withoutDuplicates(_ found: [CGRect]) -> [CGRect] {
        found.sorted { $0.width * $0.height > $1.width * $1.height }.reduce(into: []) { kept, box in
            if !isCopy(box, of: kept) { kept.append(box) }
        }
    }

    private static func isCopy(_ box: CGRect, of others: [CGRect]) -> Bool {
        others.contains { other in
            let overlap = other.intersection(box)
            return !overlap.isNull && overlap.width * overlap.height > 0.6 * box.width * box.height
        }
    }

    /// Whole frame plus overlapping tiles, for finding someone anew.
    static func everywhere(_ size: CGSize) -> [CGRect] {
        var regions = [CGRect(origin: .zero, size: size)]
        let (w, h) = (size.width / 2, size.height / 2)
        for column in 0..<3 {
            for row in 0..<3 { regions.append(CGRect(x: CGFloat(column) * w / 2, y: CGFloat(row) * h / 2, width: w, height: h)) }
        }
        return regions
    }

    /// Two areas around where the player was last seen, to be tried in this order. Vision finds a person who fills about
    /// a third of the picture best, and some poses only when they fill more of it.
    static func around(_ box: CGRect, in size: CGSize) -> [CGRect] {
        [3.2, 2.2].map { area(box, times: $0, in: size) }
    }

    /// A smaller person needs a smaller area.
    private static func area(_ box: CGRect, times factor: CGFloat, in size: CGSize) -> CGRect {
        let height = min(size.height, max(400, box.height * factor))
        let width = min(size.width, max(500, height * 1.25))
        let x = min(max(0, box.midX - width / 2), size.width - width)
        let y = min(max(0, box.midY - height / 2), size.height - height)
        return CGRect(x: x, y: y, width: width, height: height)
    }
}
