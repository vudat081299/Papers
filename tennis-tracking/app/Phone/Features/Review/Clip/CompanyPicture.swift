import SwiftUI

/// How the other swings look: always fainter than the stroke on screen.
private enum CompanyLook {
    static let line = Palette.faint.opacity(0.42)
    static let band = Palette.faint.opacity(0.16)
    static let width: CGFloat = 1
    static let jolt = Palette.faint
    static let dashes = StrokeStyle(lineWidth: 1, dash: [3, 3])
}

/// The earlier swings, the moment they are all laid on, and the band of what is usual, behind the curve of the stroke on screen.
@MainActor
struct CompanyPicture: View {
    let curve: ClipCurve

    var body: some View {
        Canvas { context, size in
            let rect = CGRect(origin: .zero, size: size)
            let edges = curve.usualEdges
            for (high, low) in zip(edges.high, edges.low) {
                let band = Path { path in
                    path.addLines(curve.places(of: high, in: rect) + curve.places(of: low, in: rect).reversed())
                    path.closeSubpath()
                }
                context.fill(band, with: .color(CompanyLook.band))
            }
            if let jolt = curve.jolt, curve.span.contains(jolt) {
                let x: CGFloat = size.width * CGFloat(curve.share(of: jolt))
                context.stroke(Path { $0.addLines([CGPoint(x: x, y: 0), CGPoint(x: x, y: size.height)]) }, with: .color(CompanyLook.jolt), style: CompanyLook.dashes)
            }
            for line in curve.earlierLines {
                context.stroke(Path { $0.addLines(curve.places(of: line, in: rect)) }, with: .color(CompanyLook.line), style: StrokeStyle(lineWidth: CompanyLook.width, lineJoin: .round))
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// What the faint lines, the dashes and the band are.
@MainActor
struct SwingCompanyLegend: View {
    /// `nil` when there is nothing to compare with, or not yet.
    let company: SwingCompany?

    var body: some View {
        ChipFlow(spacing: Space.m) {
            entry("cú này") { Capsule().fill(Palette.jade).frame(width: 14, height: 2.5) }
            if let company, !company.earlier.isEmpty {
                entry("\(company.earlier.count) cú cùng kiểu trước") { Capsule().fill(CompanyLook.line).frame(width: 14, height: 1.5) }
            }
            if company?.snapS != nil {
                entry("lúc giật") {
                    Path { $0.addLines([CGPoint(x: 1, y: 0), CGPoint(x: 1, y: 12)]) }.stroke(CompanyLook.jolt, style: CompanyLook.dashes)
                        .frame(width: 2, height: 12)
                }
            }
            if company?.hasUsual == true {
                entry("hay gặp") { RoundedRectangle(cornerRadius: 2).fill(CompanyLook.band).frame(width: 14, height: 10) }
            }
        }
        .font(.footnote.weight(.medium))
        .foregroundStyle(Palette.faint)
        // Belongs to the curve, which does not grow either.
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    private func entry<Mark: View>(_ text: String, @ViewBuilder mark: () -> Mark) -> some View {
        HStack(spacing: 6) {
            mark().accessibilityHidden(true)
            Text(text)
        }
        .accessibilityElement(children: .combine)
    }
}
