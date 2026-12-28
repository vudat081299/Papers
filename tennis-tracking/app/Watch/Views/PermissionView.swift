import SwiftUI

/// Says why, before the question of the system covers the screen.
struct PermissionView: View {
    let ask: () -> Void

    var body: some View {
        Dial(mood: .ready, ring: .empty) {
            Text("Cho phép để ghi khi tắt màn hình")
                .font(.headline)
                .foregroundStyle(Palette.ink)
                .lineLimit(4)
            Button("Tiếp", action: ask)
                .buttonStyle(PillButtonStyle())
                .padding(.top, Space.xs)
        }
    }
}
