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
                Text(tally.shareIn.map(Format.percent) ?? "\(tally.counts[.in] ?? 0)/\(tally.known)")
                    .font(.largeTitle.bold().monospacedDigit()).tracking(-1).contentTransition(.numericText())
                Text(kind == nil ? "vào sân" : "\(name) vào sân").font(.headline)
            }
        } trailing: {
            Text(tally.known == tally.total ? "\(tally.total) cú" : "\(tally.known) cú rõ kết quả").font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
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

/// One part of the bar, small.
@MainActor
struct OutcomeMark: View {
    let outcome: ShotOutcome?
    @ScaledMetric private var side: CGFloat = 14

    init(_ outcome: ShotOutcome?) { self.outcome = outcome }

    var body: some View {
        SwatchBox(Swatch(outcome)).frame(width: side, height: side).accessibilityHidden(true)
    }
}
