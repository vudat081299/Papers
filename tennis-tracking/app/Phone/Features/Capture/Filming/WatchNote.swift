import SwiftUI

/// That the Watch records, and quietly whether something is wrong with it. Always one pill in one place: a small sign for what can wait, the worst
/// in words for what spoils the recording. The rest is one tap away and covers nothing until then.
@MainActor
struct WatchNote: View {
    let troubles: WatchTroubles
    /// The screen stays lit while it is read.
    let onOpen: (Bool) -> Void
    @State private var isOpen = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Group {
            if troubles.items.isEmpty { pill } else {
                Button { isOpen = true } label: { pill.frame(minHeight: Touch.small).contentShape(Rectangle()) }
                    .buttonStyle(.plain)
                    .accessibilityHint("Xem nghĩa là gì và cách sửa")
                    .popover(isPresented: $isOpen) { explanation }
            }
        }
        .animation(reduceMotion ? nil : .easeInOut, value: troubles.urgent)
        .onChange(of: isOpen) { onOpen(isOpen) }
        .onDisappear { if isOpen { onOpen(false) } }
        // It went away by itself while it was being read.
        .onChange(of: troubles.items.isEmpty) { if troubles.items.isEmpty { isOpen = false } }
    }

    private var pill: some View {
        FieldPill(text: troubles.urgent ?? "Watch đang ghi") {
            if troubles.urgent != nil {
                Image(systemName: Severity.warning.symbol).foregroundStyle(Palette.nightAmber).accessibilityHidden(true)
            } else {
                Image(systemName: "circle.fill").font(.caption).foregroundStyle(Palette.recording)
                    .symbolEffect(.pulse, isActive: !reduceMotion).accessibilityHidden(true)
                if !troubles.items.isEmpty { Image(systemName: "info.circle").foregroundStyle(Palette.onNightFaint).accessibilityHidden(true) }
            }
        }
    }

    private var explanation: some View {
        ViewThatFits(in: .vertical) {
            sentences
            ScrollView { sentences }
        }
        .frame(width: 320)
        .foregroundStyle(Palette.onNight)
        .presentationCompactAdaptation(.popover)
        .presentationBackground(Palette.night)
        .environment(\.colorScheme, .dark)
    }

    private var sentences: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            ForEach(troubles.items) { TwoLines($0.title, $0.remedy, ink: Palette.onNightFaint) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Space.page)
    }
}
