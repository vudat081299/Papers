import SwiftUI
import TennisCore

/// Rows with the filter bar, used on the session screen and behind every number of the summary.
@MainActor
struct StrokeListSection: View {
    let model: ReviewModel
    @Binding var filter: StrokeFilter
    /// Strokes chosen to be changed together; `nil` when not choosing.
    @Binding var picked: Set<String>?
    @State private var showsFilter = false

    var body: some View {
        let shown = filter.apply(model.items)
        let ids = shown.map(\.id)
        Section {
            if shown.isEmpty {
                ContentUnavailableView {
                    Label(model.items.isEmpty ? "Chưa có cú nào" : "Không có cú nào khớp bộ lọc", systemImage: "line.3.horizontal.decrease.circle")
                } description: {
                    Text(model.items.isEmpty ? "App không thấy nhịp vung nào đủ nhanh. Bạn có thể tự thêm cú trên video." : "Thử bỏ bớt điều kiện.")
                } actions: {
                    if !filter.isEmpty { Button("Bỏ lọc") { filter = StrokeFilter() } }
                }
            }
            ForEach(shown) { item in
                if let chosen = picked {
                    let isOn = chosen.contains(item.id)
                    Button { picked?.formSymmetricDifference([item.id]) } label: {
                        HStack {
                            Image(systemName: isOn ? "checkmark.circle.fill" : "circle").foregroundStyle(isOn ? Color.accentColor : .secondary)
                            StrokeRow(item: item)
                        }
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(isOn ? .isSelected : [])
                } else {
                    NavigationLink {
                        StrokeDetailView(model: model, ids: ids, start: item.id)
                    } label: {
                        StrokeRow(item: item)
                    }
                    .swipeActions(edge: .trailing) {
                        Button("Không phải cú", systemImage: "nosign", role: .destructive) { Task { await model.reject(item) } }
                    }
                }
            }
        } header: {
            VStack(alignment: .leading, spacing: 8) {
                kindChips
                HStack {
                    Text(shown.count == model.items.count ? "\(shown.count) cú" : "\(shown.count) trên \(model.items.count) cú")
                    Spacer()
                    Button(picked == nil ? "Chọn nhiều" : "Xong") { picked = picked == nil ? [] : nil }
                        .frame(minHeight: Theme.minTouch)
                        .disabled(shown.isEmpty && picked == nil)
                    Button { showsFilter = true } label: {
                        Label(filter.activeCount == 0 ? "Lọc" : "Lọc (\(filter.activeCount))", systemImage: "line.3.horizontal.decrease")
                            .labelStyle(.tight)
                            .frame(minHeight: Theme.minTouch)
                    }
                    // On the button, not the section: a list applies section modifiers to every row.
                    .sheet(isPresented: $showsFilter) { FilterSheet(filter: $filter, lastMinute: model.lastMinute) }
                }
                .font(.subheadline)
            }
            .textCase(nil)
            .foregroundStyle(.primary)
        }
    }

    private var kindChips: some View {
        let counts = SessionSummary.counts(model.rows)
        return ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                chip("Tất cả", isOn: filter.kinds.isEmpty && !filter.onlyMarked) {
                    filter.kinds = []
                    filter.onlyMarked = false
                }
                if model.items.contains(where: \.isMarked) {
                    chip("Cú đã đánh dấu \(model.items.filter(\.isMarked).count)", isOn: filter.onlyMarked) { filter.onlyMarked.toggle() }
                }
                ForEach((StrokeKind.playable + [.unknown]).filter { counts[$0] != nil }, id: \.self) { kind in
                    chip("\(kind.title) \(counts[kind] ?? 0)", isOn: filter.kinds == [kind]) { filter.kinds = filter.kinds == [kind] ? [] : [kind] }
                }
            }
        }
    }

    private func chip(_ title: String, isOn: Bool, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.subheadline.weight(isOn ? .semibold : .regular))
                .padding(.horizontal, 14)
                .frame(minHeight: Theme.minTouch)
                .background(isOn ? Color.accentColor : Color(.tertiarySystemFill), in: Capsule())
                .foregroundStyle(isOn ? Color.white : .primary)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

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
            HStack {
                Button(items.count == shown.count ? "Bỏ chọn" : "Chọn hết") { picked = items.count == shown.count ? [] : Set(shown.map(\.id)) }
                Spacer()
                Menu {
                    ForEach(StrokeKind.playable, id: \.self) { kind in
                        Button(kind.title, systemImage: kind.symbol) {
                            Task {
                                await model.setKind(kind, for: items)
                                if model.error == nil { picked = nil }
                            }
                        }
                    }
                } label: {
                    Text("Đổi loại \(items.count) cú").fontWeight(.semibold)
                }
                .disabled(items.isEmpty)
            }
            .frame(minHeight: Theme.minTouch)
            .padding(.horizontal, 20)
            .padding(.vertical, 6)
            .background(.bar)
        }
    }
}
