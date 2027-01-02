import SwiftUI

/// Both places said something about this stroke, with both answers.
@MainActor
struct ClashNotice: View {
    let clash: StrokeClash
    /// `true`: what the app uses now stays.
    let onSettle: (Bool) -> Void

    var body: some View {
        VStack(spacing: Space.xs) {
            Notice(.warning, title: StrokeClash.title, text: clash.text)
            SideBySide {
                Button("Giữ như đang dùng") { onSettle(true) }.buttonStyle(.text)
            } trailing: {
                Button("Dùng bản kia") { onSettle(false) }.buttonStyle(.text)
            }
            .padding(.horizontal, Space.m)
        }
    }
}
