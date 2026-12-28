import SwiftUI
import TennisCore

/// Changes the result and the kind of a stroke. Closes by itself, so that the change is seen on the page behind it.
@MainActor
struct StrokeEditor: View {
    let item: StrokeItem
    let onResult: (ShotOutcome) -> Void
    let onClear: () -> Void
    let onKind: (StrokeKind) -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.l) {
                    VStack(alignment: .leading, spacing: Space.s) {
                        title("Kết quả")
                        OutcomeButtons(arrangement: .row, selected: item.outcome) { outcome in close { if outcome != item.outcome { onResult(outcome) } } }
                        Button("Bỏ kết quả này") { close(onClear) }.buttonStyle(.text)
                    }
                    VStack(alignment: .leading, spacing: Space.s) {
                        title("Loại cú")
                        KindChips(selected: item.kind) { kind in close { onKind(kind) } }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(Space.page)
            }
            .screenBackground()
            .navigationTitle("Sửa cú này")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Đóng") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }

    private func title(_ text: String) -> some View {
        Text(text).font(.headline).foregroundStyle(Palette.ink).accessibilityAddTraits(.isHeader)
    }

    private func close(_ change: () -> Void) {
        change()
        dismiss()
    }
}
