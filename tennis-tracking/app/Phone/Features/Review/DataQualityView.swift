import SwiftUI

/// The measured facts behind one session, and what is wrong with them.
@MainActor
struct DataQualityView: View {
    let quality: DataQuality

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                ForEach(quality.concerns, id: \.self) { Notice(.warning, text: $0) }
                Card {
                    ForEach(quality.lines) { line in
                        LabeledContent(line.title) { Text(line.value).monospacedDigit().foregroundStyle(Palette.faint) }
                            .font(.subheadline)
                            .accessibilityElement(children: .combine)
                    }
                }
            }
            .padding(Space.l)
        }
        .screenBackground()
        .navigationTitle("Dữ liệu của buổi")
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// One line at the end of the summary.
@MainActor
struct DataQualityRow: View {
    let quality: DataQuality

    var body: some View {
        let severity: Severity = quality.concerns.isEmpty ? .good : .warning
        NavigationLink {
            DataQualityView(quality: quality)
        } label: {
            Card {
                RowLabel(quality.concerns.isEmpty ? "Dữ liệu tốt" : "Dữ liệu cần xem: \(quality.concerns.count) điều", symbol: severity.symbol, tint: severity.ink)
                    .padding(.vertical, -Space.s)
            }
        }
        .buttonStyle(.plain)
    }
}
