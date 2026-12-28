import SwiftUI

/// Says why, before the question of the system covers the screen.
struct PermissionView: View {
    @Environment(WatchModel.self) private var model

    var body: some View {
        ViewThatFits(in: .vertical) {
            VStack(spacing: Space.s) {
                CourtScene().frame(minHeight: 40, maxHeight: .infinity)
                question
            }
            ScrollView {
                VStack(spacing: Space.s) { question }
            }
        }
        .fillsScreen()
    }

    @ViewBuilder
    private var question: some View {
        Text("Cho phép để ghi cả khi tắt màn hình")
            .font(.headline)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
        Button("Tiếp") { Task { await model.askPermission() } }
            .buttonStyle(BigButtonStyle())
            .frame(height: Touch.button)
    }
}
