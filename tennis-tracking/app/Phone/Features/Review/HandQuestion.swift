import SwiftUI

/// The doubt about the declared hands, with both answers.
@MainActor
struct HandQuestion: View {
    let check: HandCheck
    let onOpen: () -> Void
    let onConfirm: () -> Void

    var body: some View {
        VStack(spacing: Space.xs) {
            Notice(.warning, title: check.title, text: check.text)
            SideBySide {
                Button("Kiểm tra tay cầm vợt", action: onOpen).buttonStyle(.text)
            } trailing: {
                Button("Đã đúng", action: onConfirm).buttonStyle(.text)
            }
            .padding(.horizontal, Space.m)
        }
    }
}
