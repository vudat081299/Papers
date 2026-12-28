import SwiftUI
import TennisCore

/// Rows with the filter bar, used on the session screen and behind every number of the summary.
@MainActor
struct StrokeListSection: View {
    let model: ReviewModel
    @Binding var filter: StrokeFilter
    /// Strokes chosen to be changed together; `nil` when not choosing.
    @Binding var picked: Set<String>?

    var body: some View {
        let shown = filter.apply(model.items)
        let ids = shown.map(\.id)
        Section {
            if shown.isEmpty { empty }
            ForEach(shown) { item in
                Group {
                    if let picked { choice(item, isOn: picked.contains(item.id)) } else { link(item, among: ids) }
                }
                .listRowBackground(Palette.surface)
            }
        } header: {
            StrokeFilterBar(model: model, filter: $filter, shown: shown.count)
                .textCase(nil)
                .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: Space.s, trailing: 0))
        }
    }

    private func link(_ item: StrokeItem, among ids: [String]) -> some View {
        NavigationLink {
            StrokeDetailView(model: model, ids: ids, start: item.id)
        } label: {
            StrokeRow(item: item)
        }
        .swipeActions(edge: .trailing) {
            Button("Không phải cú", systemImage: "nosign", role: .destructive) { Task { await model.reject(item) } }
        }
    }

    private func choice(_ item: StrokeItem, isOn: Bool) -> some View {
        Button { picked?.formSymmetricDifference([item.id]) } label: {
            HStack(spacing: Space.s) {
                Image(systemName: isOn ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(isOn ? Palette.accent : Palette.faint)
                StrokeRow(item: item)
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    private var empty: some View {
        VStack(spacing: Space.s) {
            Text(model.items.isEmpty ? "Chưa có cú nào" : "Không có cú nào khớp").font(.headline)
            Text(model.items.isEmpty ? "App không thấy nhịp vung nào đủ nhanh. Bạn có thể tự thêm cú trên video." : "Thử bỏ bớt điều kiện.")
                .font(.subheadline).foregroundStyle(Palette.faint)
            if !filter.isEmpty { Button("Bỏ lọc") { filter = StrokeFilter() }.buttonStyle(.text) }
        }
        .multilineTextAlignment(.center)
        .foregroundStyle(Palette.ink)
        .frame(maxWidth: .infinity)
        .padding(.vertical, Space.xl)
        .listRowBackground(Color.clear)
    }
}
