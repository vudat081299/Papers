import SwiftUI
import TennisCore

/// The kinds of the session with their counts, each a tap away, and the button to every other filter.
@MainActor
struct StrokeFilterBar: View {
    let model: ReviewModel
    @Binding var filter: StrokeFilter
    /// Strokes left by the filter.
    let shown: Int
    @State private var showsFilter = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: Space.s) {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: Space.s) { chips }.padding(.trailing, Space.l)
                }
                // Chips fade out where more of them follow, instead of being cut.
                .mask {
                    HStack(spacing: 0) {
                        Rectangle()
                        LinearGradient(colors: [.black, .clear], startPoint: .leading, endPoint: .trailing).frame(width: Space.l)
                    }
                }
                more
            }
            if !filter.isEmpty {
                HStack {
                    Text("\(shown) trên \(model.items.count) cú").monospacedDigit().contentTransition(.numericText())
                    Spacer(minLength: Space.s)
                    Button("Bỏ lọc") { filter = StrokeFilter() }.buttonStyle(.text)
                }
                .font(.subheadline)
                .foregroundStyle(Palette.faint)
            }
        }
    }

    @ViewBuilder private var chips: some View {
        let counts = SessionSummary.counts(model.rows)
        let marked = model.items.filter(\.isMarked).count
        let misses = model.items.filter { $0.outcome?.isMiss == true }.count
        chip("Tất cả", model.items.count, isOn: filter.isEmpty) {
            filter = StrokeFilter()
        } mark: { EmptyView() }
        if marked > 0 {
            chip("Đã đánh dấu", marked, isOn: filter.onlyMarked) { filter.onlyMarked.toggle() } mark: { Image(systemName: "flag.fill").font(.caption) }
        }
        if misses > 0 {
            let isOn = filter.results == StrokeFilter.Result.misses
            chip("Hỏng", misses, isOn: isOn, showsTitle: true) { filter.results = isOn ? [] : StrokeFilter.Result.misses } mark: {
                Image(systemName: "xmark").font(.caption.weight(.bold)).foregroundStyle(isOn ? Palette.onAccent : Palette.danger)
            }
        }
        ForEach((StrokeKind.playable + [.unknown]).filter { counts[$0] != nil }, id: \.self) { kind in
            let isOn = filter.kinds == [kind]
            chip(kind.title, counts[kind] ?? 0, isOn: isOn) { filter.kinds = isOn ? [] : [kind] } mark: {
                KindChipMark(kind: kind, isOn: isOn)
            }
        }
    }

    /// The name shows once the chip is on; before that its mark says enough, and more chips fit.
    private func chip<Mark: View>(_ title: String, _ count: Int, isOn: Bool, showsTitle: Bool = false, _ action: @escaping () -> Void, @ViewBuilder mark: () -> Mark) -> some View {
        let mark = mark()
        let isNamed = isOn || showsTitle || Mark.self == EmptyView.self
        return Chip(isOn: isOn, action: action) {
            mark
            if isNamed { Text(title) }
            Text("\(count)").monospacedDigit()
        }
        .accessibilityLabel("\(title), \(count) cú")
    }

    private var more: some View {
        let others = filter.activeCount - (filter.kinds.isEmpty ? 0 : 1) - (filter.onlyMarked ? 1 : 0) - (filter.results == StrokeFilter.Result.misses ? 1 : 0)
        return Button { showsFilter = true } label: {
            Image(systemName: others > 0 ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle")
                .font(.title2)
                .foregroundStyle(Palette.accent)
                .frame(width: Touch.small, height: Touch.small)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(others > 0 ? "Lọc, \(others) điều kiện" : "Lọc")
        // On the button, not the section: a list applies section modifiers to every row.
        .sheet(isPresented: $showsFilter) { FilterSheet(filter: $filter, model: model) }
    }
}
