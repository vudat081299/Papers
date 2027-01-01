import SwiftUI

extension View {
    /// The small grey words everywhere: a remark, a detail, a hint. `Palette.onNightFaint` on a dark ground.
    func smallPrint(_ ink: Color = Palette.faint) -> some View { font(.footnote.weight(.medium)).foregroundStyle(ink) }

    /// The largest words of a page.
    func bigTitle() -> some View {
        font(.largeTitle.bold()).tracking(-0.8).fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
    }
}

/// What it is, and a few small words about it. In the rows of a `CardFrame` it is `RowWords`.
@MainActor
struct TwoLines: View {
    let title: Text
    let detail: String?
    var isSmall = false
    var ink = Palette.faint
    var alignment = HorizontalAlignment.leading

    init(_ title: Text, _ detail: String?, isSmall: Bool = false, ink: Color = Palette.faint, alignment: HorizontalAlignment = .leading) {
        (self.title, self.detail, self.isSmall, self.ink, self.alignment) = (title, detail, isSmall, ink, alignment)
    }

    init(_ title: String, _ detail: String?, isSmall: Bool = false, ink: Color = Palette.faint, alignment: HorizontalAlignment = .leading) {
        self.init(Text(title), detail, isSmall: isSmall, ink: ink, alignment: alignment)
    }

    var body: some View {
        VStack(alignment: alignment, spacing: 2) {
            title.font(isSmall ? .subheadline.weight(.semibold) : .headline)
            if let detail, !detail.isEmpty { Text(detail).smallPrint(ink) }
        }
        .multilineTextAlignment(alignment == .center ? .center : .leading)
    }
}
