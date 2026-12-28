import SwiftUI
import TennisCore

/// Changes the kind of every chosen stroke at once.
@MainActor
struct StrokePickBar: View {
    let model: ReviewModel
    let shown: [StrokeItem]
    @Binding var picked: Set<String>?

    var body: some View {
        if let chosen = picked {
            // Only what is on screen: a filter may have hidden some of the chosen ones since.
            let items = shown.filter { chosen.contains($0.id) }
            let hasAll = !shown.isEmpty && items.count == shown.count
            HStack(spacing: Space.l) {
                Button(hasAll ? "Bỏ chọn" : "Chọn hết") { picked = hasAll ? [] : Set(shown.map(\.id)) }.buttonStyle(.text)
                Spacer(minLength: 0)
                if items.isEmpty {
                    Text("Chạm để chọn cú").font(.subheadline).foregroundStyle(Palette.faint)
                } else {
                    KindMenu(title: "Đổi loại \(items.count) cú") { rename(items, to: $0) }
                }
                Spacer(minLength: 0)
                Button("Xong") { picked = nil }.buttonStyle(.text)
            }
            .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
            .padding(.horizontal, Space.l)
            .padding(.vertical, Space.xs)
            .background(Palette.surface.ignoresSafeArea(edges: .bottom))
        }
    }

    private func rename(_ items: [StrokeItem], to kind: StrokeKind) {
        Task {
            await model.setKind(kind, for: items)
            if model.error == nil { picked = nil }
        }
    }
}
