import SwiftUI
import TennisCore

/// How often the player stood on each square metre.
@MainActor
struct StandingPart: View {
    /// `nil` with too few strokes to count.
    let squares: StandingSquares?
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if let squares {
            PagePart {
                let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.m)) : AnyLayout(HStackLayout(alignment: .top, spacing: Space.l))
                layout {
                    VStack(alignment: .leading, spacing: Space.xs) {
                        Text("Đứng ở đâu").font(.headline).accessibilityAddTraits(.isHeader)
                        Text("Ô càng đậm càng nhiều cú, mỗi ô 1 m. Vạch đậm là vạch cuối. \(squares.zones).")
                            .font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    SquaresChart(squares: squares.counts.map { .init(ahead: $0.key.x, across: $0.key.y, count: $0.value) }).frame(width: 168)
                }
            }
        } else {
            PagePart("Đứng ở đâu", remark: "Cần \(TennisConfig.positionMinStrokes) cú có chỗ đứng thì app mới đếm theo từng ô.") {}
        }
    }
}
