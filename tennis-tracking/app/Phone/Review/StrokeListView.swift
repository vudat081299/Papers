import SwiftUI
import TennisCore

@MainActor
struct StrokeRow: View {
    let item: StrokeItem

    var body: some View {
        HStack(spacing: 12) {
            KindBadge(kind: item.kind)
            VStack(alignment: .leading, spacing: 2) {
                Text(item.kind.title).font(.body.weight(.medium))
                Text(facts)
                    .font(.footnote).foregroundStyle(.secondary)
            }
            Spacer(minLength: 8)
            if item.isCorrected { Image(systemName: "pencil").font(.footnote).foregroundStyle(.secondary) }
            if let outcome = item.outcome {
                Label(outcome.title, systemImage: outcome.symbol)
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Theme.color(outcome))
                    .labelStyle(.titleOnly)
                    .padding(.horizontal, 8).padding(.vertical, 4)
                    .background(Theme.color(outcome).opacity(0.14), in: Capsule())
            }
        }
        .frame(minHeight: Theme.minTouch)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken)
    }

    private var facts: String {
        var parts = [Format.clock(item.minute * 60)]
        if let peak = item.peakDPS { parts.append(Format.swing(peak)) }
        if item.depth != nil { parts.append(item.zone.title) }
        return parts.joined(separator: " · ")
    }

    private var spoken: String {
        var parts = [item.kind.title, "phút \(Int(item.minute))"]
        if let peak = item.peakDPS { parts.append("tốc độ xoay \(Format.number(peak)) độ mỗi giây") }
        if item.depth != nil { parts.append(item.zone.title) }
        parts.append(item.outcome.map { "kết quả " + $0.title } ?? "chưa ghi kết quả")
        if item.isCorrected { parts.append("bạn đã sửa") }
        return parts.joined(separator: ", ")
    }
}

/// Rows with the filter bar, used on the session screen and behind every number of the summary.
@MainActor
struct StrokeListSection: View {
    let model: ReviewModel
    @Binding var filter: StrokeFilter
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
                NavigationLink {
                    StrokeDetailView(model: model, ids: ids, start: item.id)
                } label: {
                    StrokeRow(item: item)
                }
                .swipeActions(edge: .trailing) {
                    Button("Không phải cú", systemImage: "nosign", role: .destructive) { Task { await model.reject(item) } }
                }
            }
        } header: {
            VStack(alignment: .leading, spacing: 8) {
                kindChips
                HStack {
                    Text(shown.count == model.items.count ? "\(shown.count) cú" : "\(shown.count) trên \(model.items.count) cú")
                    Spacer()
                    Button { showsFilter = true } label: {
                        Label(filter.activeCount == 0 ? "Lọc" : "Lọc (\(filter.activeCount))", systemImage: "line.3.horizontal.decrease")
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
                chip("Tất cả", isOn: filter.kinds.isEmpty) { filter.kinds = [] }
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

/// The strokes behind one number.
@MainActor
struct StrokeListView: View {
    let title: String
    let model: ReviewModel
    @State private var filter: StrokeFilter

    init(title: String, model: ReviewModel, filter: StrokeFilter) {
        self.title = title
        self.model = model
        _filter = State(initialValue: filter)
    }

    var body: some View {
        List { StrokeListSection(model: model, filter: $filter) }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ReelLink(model: model, items: filter.apply(model.items)) }
            .errorAlert("Có lỗi", message: Bindable(model).error)
    }
}
