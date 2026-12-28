import SwiftUI

/// Deleting a trial, behind a menu and a question.
@MainActor
struct TrialMenu: View {
    let onDelete: () async -> Void
    @State private var asksToDelete = false

    var body: some View {
        Menu {
            Button("Xoá phiên thử", systemImage: "trash", role: .destructive) { asksToDelete = true }
        } label: {
            Image(systemName: "ellipsis").font(.headline).foregroundStyle(Palette.onNight)
                .frame(width: Touch.small, height: Touch.small)
                .background(Palette.nightGlass, in: Circle())
                .contentShape(Circle())
        }
        .accessibilityLabel("Thêm")
        .confirmationDialog("Xoá phiên thử?", isPresented: $asksToDelete, titleVisibility: .visible) {
            Button("Xoá", role: .destructive) { Task { await onDelete() } }
        } message: {
            Text("Các buổi đã quay vẫn còn. Chỉ mất thứ tự bốc thăm và kết quả so sánh.")
        }
    }
}
