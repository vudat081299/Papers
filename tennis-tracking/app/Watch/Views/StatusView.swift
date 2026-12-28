import SwiftUI

/// How the recording is doing, in full.
struct StatusView: View {
    let cautions: [Caution]
    let startedAt: Date?
    let battery: Double?
    /// `nil` when a caution says it already.
    let camera: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.s) {
                if cautions.isEmpty {
                    Label("Đang ghi tốt", systemImage: Severity.good.symbol)
                        .font(.headline)
                        .foregroundStyle(Palette.good)
                } else {
                    ForEach(cautions) { CautionView(caution: $0) }
                }
                facts
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, ScreenLayout.side)
        }
    }

    private var facts: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let startedAt { RecordingClock(label: "Đã ghi ", startedAt: startedAt) }
            if let battery { Text("Pin \(Format.percent(battery))") }
            if let camera { Text(camera) }
        }
        .font(.footnote)
        .foregroundStyle(Palette.faint)
    }
}
