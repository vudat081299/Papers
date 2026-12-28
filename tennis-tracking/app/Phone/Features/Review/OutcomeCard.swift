import SwiftUI
import TennisCore

/// What became of the strokes, and the missed ones to watch again.
@MainActor
struct OutcomeCard: View {
    let model: ReviewModel

    var body: some View {
        let tally = OutcomeTally(model.items)
        Card("Kết quả") {
            if tally.recorded == 0 {
                Text("Ghi kết quả vài cú là xem lại được ngay những cú hỏng.").font(.subheadline).foregroundStyle(Palette.faint)
            } else {
                OutcomeSummary(tally: tally) { result in StrokeListView(title: result.title, model: model, filter: StrokeFilter(results: [result])) }
                if !tally.misses.isEmpty, model.videoURL != nil { misses(tally.misses) }
            }
        } trailing: {
            Text("\(tally.recorded)/\(tally.total) có kết quả").font(.subheadline.monospacedDigit()).foregroundStyle(Palette.faint)
        }
    }

    private func misses(_ items: [StrokeItem]) -> some View {
        NavigationLink {
            ReelView(model: model, items: items)
        } label: {
            Label("Xem lại \(items.count) cú hỏng", systemImage: "play.fill")
        }
        .buttonStyle(.secondary)
    }
}

/// The share in, the bar, and the count of each result, which opens its strokes when `strokes` is given.
@MainActor
struct OutcomeSummary<Strokes: View>: View {
    let tally: OutcomeTally
    private let strokes: ((StrokeFilter.Result) -> Strokes)?

    init(tally: OutcomeTally, @ViewBuilder strokes: @escaping (StrokeFilter.Result) -> Strokes) {
        self.tally = tally
        self.strokes = strokes
    }

    init(tally: OutcomeTally) where Strokes == EmptyView {
        self.tally = tally
        strokes = nil
    }

    var body: some View {
        if let share = tally.shareIn { headline(share) }
        SplitBar.outcomes(tally.counts, missing: tally.missing)
        CountGrid {
            ForEach(ShotOutcome.buttons, id: \.self) { cell(.recorded($0), tally.counts[$0] ?? 0) }
            if tally.missing > 0 { cell(.missing, tally.missing) }
        }
    }

    private func headline(_ share: Double) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 6) { rate(share) }
            VStack(alignment: .leading, spacing: 0) { rate(share) }
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private func rate(_ share: Double) -> some View {
        Text(Format.percent(share)).font(.title.bold().monospacedDigit()).contentTransition(.numericText())
        Text("vào, trong \(tally.known) cú rõ kết quả").font(.subheadline).foregroundStyle(Palette.faint)
    }

    @ViewBuilder private func cell(_ result: StrokeFilter.Result, _ count: Int) -> some View {
        let cell = CountCell(title: result == .missing ? "Còn thiếu" : result.title, count: count) { OutcomeMark(result.outcome) }
        if count > 0, let strokes {
            NavigationLink { strokes(result) } label: { cell }.buttonStyle(.plain)
        } else {
            cell
        }
    }
}

/// One part of the bar, small.
@MainActor
struct OutcomeMark: View {
    let outcome: ShotOutcome?
    @ScaledMetric private var side: CGFloat = 16

    init(_ outcome: ShotOutcome?) { self.outcome = outcome }

    var body: some View {
        SwatchBox(Swatch(outcome)).frame(width: side, height: side).accessibilityHidden(true)
    }
}
