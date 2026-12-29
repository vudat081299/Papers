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
                if !quality.devices.lines.isEmpty { devices }
            }
            .padding(Space.l)
        }
        .screenBackground()
        .bandNavigation("Dữ liệu của buổi")
    }

    private var devices: some View {
        Card("Thiết bị") {
            ForEach(quality.devices.lines) { line in
                ValueRow(line.title, line.value).font(.subheadline)
            }
            if let text = quality.devices.notMeasured { Text(text).font(.footnote).foregroundStyle(Palette.faint) }
        }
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

/// One line at the end of the session page.
@MainActor
struct DataQualityLabel: View {
    let quality: DataQuality

    var body: some View {
        let severity: Severity = quality.concerns.isEmpty ? .good : .warning
        RowLabel(quality.concerns.isEmpty ? "Dữ liệu tốt" : "Dữ liệu cần xem: \(quality.concerns.count) điều", symbol: severity.symbol, tint: severity.ink)
    }
}
