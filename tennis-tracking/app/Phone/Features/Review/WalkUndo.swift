import SwiftUI

/// What was written last, and the way back. It keeps its room while there is nothing to take back, so that the buttons stay where they are.
@MainActor
struct WalkUndo: View {
    /// `nil`: nothing.
    let text: String?
    var tint = Palette.ink
    let onUndo: () -> Void

    var body: some View {
        HStack(spacing: Space.s) {
            Text(text ?? " ").font(.footnote.weight(.medium)).lineLimit(2).frame(maxWidth: .infinity, alignment: .leading)
            Button("Hoàn tác", action: onUndo).buttonStyle(.text(tint))
        }
        .opacity(text == nil ? 0 : 1)
        .disabled(text == nil)
        .accessibilityHidden(text == nil)
    }
}
