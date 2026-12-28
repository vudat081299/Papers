import SwiftUI

/// The measured facts behind one session, and what is wrong with them.
@MainActor
struct DataQualityView: View {
    let quality: DataQuality
    /// Opens the matching of the clocks by hand; `nil` without a film.
    var onClock: (() -> Void)?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                verdict
                if quality.hasUnverifiedClocks { clocks }
                Card("Số đo") {
                    ForEach(quality.lines) { line in
                        ValueRow(line.title, line.value).font(.subheadline)
                    }
                }
            }
            .padding(Space.l)
        }
        .screenBackground()
        .navigationTitle("Dữ liệu của buổi")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var clocks: some View {
        Card("Kiểm giờ hai máy") {
            Text("Mở 3 cú, ở đầu, giữa và cuối buổi: lúc vung nhanh nhất trong hình phải trùng đỉnh của đường tốc độ. Trùng thì không cần làm gì. Lệch thì khớp giờ bằng tay.")
                .font(.subheadline)
            if let onClock {
                Button("Khớp giờ bằng tay") {
                    dismiss()
                    onClock()
                }
                .buttonStyle(.secondary)
            }
        }
    }

    private var verdict: some View {
        Card {
            if quality.concerns.isEmpty {
                StatusPill(severity: .good, text: "Dữ liệu tốt")
                Text("Không thấy điều gì đáng lo trong số đo của buổi này.").font(.subheadline)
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
    var onClock: (() -> Void)?

    var body: some View {
        let severity: Severity = quality.concerns.isEmpty ? .good : .warning
        NavigationLink {
            DataQualityView(quality: quality, onClock: onClock)
        } label: {
            Card {
                RowLabel(quality.concerns.isEmpty ? "Dữ liệu tốt" : "Dữ liệu cần xem: \(quality.concerns.count) điều", symbol: severity.symbol, tint: severity.ink)
                    .padding(.vertical, -Space.s)
            }
        }
        .buttonStyle(.plain)
    }
}
