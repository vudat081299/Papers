import SwiftUI
import TennisCore

/// Every filter of the list at once, as chips.
@MainActor
struct FilterSheet: View {
    @Binding var filter: StrokeFilter
    let model: ReviewModel
    @State private var span: MinuteSpan
    @Environment(\.dismiss) private var dismiss

    init(filter: Binding<StrokeFilter>, model: ReviewModel) {
        _filter = filter
        self.model = model
        _span = State(initialValue: MinuteSpan(filter.wrappedValue.minutes, last: model.lastMinute))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.l) {
                    group("Loại cú") { kinds }
                    group("Chỗ đứng") { zones }
                    group("Kết quả") { results }
                    if model.items.contains(where: \.isMarked) { group("Đánh dấu trên Watch") { marked } }
                    if span.last > 1 { group("Thời điểm trong buổi") { minutes } }
                }
                .padding(Space.l)
            }
            .screenBackground()
            .safeAreaInset(edge: .bottom, spacing: 0) {
                Button("Xem \(filter.apply(model.items).count) cú") { dismiss() }
                    .buttonStyle(.primary)
                    .contentTransition(.numericText())
                    .padding(Space.l)
                    .background(Palette.background.ignoresSafeArea(edges: .bottom))
            }
            .navigationTitle("Lọc")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Bỏ lọc") {
                        filter = StrokeFilter()
                        dismiss()
                    }
                    .disabled(filter.isEmpty)
                }
                ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } }
            }
        }
        .onChange(of: span) { filter.minutes = span.filter }
        .presentationDetents([.medium, .large])
    }

    private func group<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(title).font(.headline).foregroundStyle(Palette.ink).accessibilityAddTraits(.isHeader)
            content()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    // MARK: Chips

    private var kinds: some View {
        ChipFlow {
            ForEach(StrokeKind.playable + [.unknown], id: \.self) { kind in
                let isOn = filter.kinds.contains(kind)
                Chip(isOn: isOn) { filter.kinds.formSymmetricDifference([kind]) } label: {
                    KindChipMark(kind: kind, isOn: isOn)
                    Text(kind.shortTitle)
                }
                .accessibilityLabel(kind.title)
            }
        }
    }

    private var zones: some View {
        ChipFlow {
            ForEach(StandingZone.allCases.map(Optional.some) + [nil], id: \.self) { zone in
                Chip(isOn: filter.zones.contains(zone)) { filter.zones.formSymmetricDifference([zone]) } label: { Text(zone?.title ?? "Không có vị trí") }
            }
        }
    }

    private var results: some View {
        ChipFlow {
            ForEach(ShotOutcome.buttons, id: \.self) { outcome in
                result(outcome.title, .recorded(outcome)) { Image(systemName: outcome.symbol).font(.caption.weight(.bold)) }
            }
            result(StrokeFilter.Result.missing.title, .missing) { EmptyView() }
        }
    }

    private func result<Mark: View>(_ title: String, _ result: StrokeFilter.Result, @ViewBuilder mark: () -> Mark) -> some View {
        let mark = mark()
        return Chip(isOn: filter.results.contains(result)) { filter.results.formSymmetricDifference([result]) } label: {
            mark
            Text(title)
        }
    }

    private var marked: some View {
        Chip(isOn: filter.onlyMarked) { filter.onlyMarked.toggle() } label: {
            Image(systemName: "flag.fill").font(.caption)
            Text("Cú đã đánh dấu")
        }
    }

    private var minutes: some View {
        Card {
            slider("Từ phút", value: $span.from)
            slider("Đến phút", value: $span.to)
        }
    }

    private func slider(_ title: String, value: Binding<Double>) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LabeledContent(title) { Text("\(Int(value.wrappedValue))").monospacedDigit() }.font(.subheadline)
            Slider(value: value, in: 0...span.last, step: 1) { Text(title) }.tint(Palette.accent)
        }
    }
}
