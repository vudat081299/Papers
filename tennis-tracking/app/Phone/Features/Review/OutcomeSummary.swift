import SwiftUI
import TennisCore

/// The share in, the bar, and the count of each result. A count opens its strokes when `onOpen` is given.
@MainActor
struct OutcomeSummary: View {
    let tally: OutcomeTally
    /// The kind the strokes are of; `nil` when they are mixed.
    var kind: StrokeKind?
    var onOpen: ((StrokeFilter.Result) -> Void)?

    private var results: [StrokeFilter.Result] { ShotOutcome.buttons.map { .recorded($0) } + [.missing] }
    private func count(_ result: StrokeFilter.Result) -> Int { result.outcome.map { tally.counts[$0] ?? 0 } ?? tally.missing }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.s) {
            headline
            if tally.total > 0 {
                SplitBar(parts: results.map { .init(id: $0.title, count: count($0), swatch: Swatch($0.outcome)) })
                ChipFlow(spacing: Space.l) {
                    ForEach(results.filter { count($0) > 0 }, id: \.self) { result in cell(result) }
                }
            }
        }
    }

    private var headline: some View {
        SideBySide {
            HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                if kind == nil, tally.recorded > 0 {
                    // No share: kinds are never counted together.
                    Text(Format.count(tally.recorded)).font(.largeTitle.bold().monospacedDigit()).tracking(-1).contentTransition(.numericText())
                    Text("cú đã chấm").font(.headline)
                } else if tally.rate.known > 0 {
                    Text(tally.rate.share.map(Format.percent) ?? "\(tally.rate.landed)/\(tally.rate.known)")
                        .font(.largeTitle.bold().monospacedDigit()).tracking(-1).contentTransition(.numericText())
                    Text("\(name) vào sân").font(.headline)
                } else {
                    Text(kind == nil ? "Chưa có kết quả nào" : "Chưa có kết quả \(name)").font(.headline)
                }
            }
        } trailing: {
            Text(kind == nil || [0, tally.total].contains(tally.rate.known) ? "\(tally.total) cú" : "\(tally.rate.known) cú rõ kết quả")
                .font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
        }
        .accessibilityElement(children: .combine)
    }

    private var name: String { (kind?.title ?? "").lowercased() }

    @ViewBuilder private func cell(_ result: StrokeFilter.Result) -> some View {
        let face = HStack(spacing: 6) {
            OutcomeMark(result.outcome)
            Text("\(count(result))").font(.headline.monospacedDigit())
            Text(result == .missing ? "chưa chấm" : result.title.lowercased()).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
        }
        .frame(minHeight: Touch.small)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
        if let onOpen { Button { onOpen(result) } label: { face }.buttonStyle(.plain) } else { face }
    }
}
