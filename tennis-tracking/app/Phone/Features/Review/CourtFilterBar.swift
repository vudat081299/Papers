import SwiftUI
import TennisCore

/// Under the court: which kind of stroke, and all of them, the ones in or the missed ones.
@MainActor
struct CourtFilterBar: View {
    @Binding var choice: CourtChoice
    let kinds: [StrokeKind]
    /// Without any result there is nothing to tell apart.
    let hasResults: Bool

    var body: some View {
        LargeTextStack(spacing: Space.s) {
            kindMenu
            if hasResults { results }
        }
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(Palette.onNight)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Space.page)
    }

    private var kindMenu: some View {
        Menu {
            Picker("Loại cú trên sân", selection: $choice.kind) {
                Text("Mọi loại").tag(StrokeKind?.none)
                ForEach(kinds, id: \.self) { Label($0.title, systemImage: $0.symbol).tag(StrokeKind?.some($0)) }
            }
        } label: {
            HStack(spacing: Space.xs) {
                Text(name)
                MenuArrow()
            }
            .lineLimit(1)
            .padding(.horizontal, Space.l)
            .frame(minHeight: Touch.small)
            .background(Palette.nightGlass, in: Capsule())
            .contentShape(Capsule())
        }
        .fixedSize()
        .accessibilityLabel("Loại cú trên sân: \(name)")
    }

    private var name: String { choice.kind?.shortTitle ?? "Mọi loại" }

    private var results: some View {
        SegmentBar(title: "Kết quả trên sân", options: CourtChoice.Result.allCases.map { .init(id: $0, name: $0.title) }, selection: choice.result, look: .night) {
            choice.result = $0
        }
    }
}
