import SwiftUI

/// The measured facts behind one session, and what is wrong with them.
@MainActor
struct DataQualityView: View {
    let quality: DataQuality

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                verdict
                Card("Số đo") {
                    ForEach(quality.lines) { line in
                        SideBySide { Text(line.title) } trailing: { Text(line.value).monospacedDigit().foregroundStyle(Palette.faint) }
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

    private var verdict: some View {
        Card {
            if quality.concerns.isEmpty {
                StatusPill(severity: .good, text: "Dữ liệu tốt")
                Text("Không thiếu mẫu, giờ hai máy khớp. Các con số của buổi này dùng được.").font(.subheadline)
            } else {
                StatusPill(severity: .warning, text: "Cần xem \(quality.concerns.count) điều")
                ForEach(quality.concerns, id: \.self) { Text($0).font(.subheadline) }
            }
        }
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
