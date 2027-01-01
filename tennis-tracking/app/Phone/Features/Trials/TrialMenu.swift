import SwiftUI

/// Deleting a trial, behind a menu and a question.
@MainActor
struct TrialMenu: View {
    var isInBar = false
    let onDelete: () async -> Void
    @State private var asksToDelete = false

    var body: some View {
        Menu {
            Button("Xoá phiên thử", systemImage: "trash", role: .destructive) { asksToDelete = true }
        } label: {
            if isInBar { BarIcon("ellipsis") } else { RoundIcon("ellipsis") }
        }
        .accessibilityLabel("Thêm")
        .confirmationDialog("Xoá phiên thử?", isPresented: $asksToDelete, titleVisibility: .visible) {
            Button("Xoá", role: .destructive) { Task { await onDelete() } }
        } message: {
            Text("Các buổi đã quay vẫn còn. Chỉ mất thứ tự bốc thăm và kết quả so sánh.")
        }
    }
}
