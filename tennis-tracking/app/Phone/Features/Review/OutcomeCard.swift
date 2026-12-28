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
                if let share = tally.shareIn { headline(share, of: tally.known) }
                SplitBar.outcomes(tally.counts, missing: tally.missing)
                counts(tally)
                if !tally.misses.isEmpty, model.videoURL != nil { misses(tally.misses) }
            }
        } trailing: {
            Text("\(tally.recorded)/\(tally.total) đã ghi").font(.subheadline.monospacedDigit()).foregroundStyle(Palette.faint)
        }
    }

    private func headline(_ share: Double, of known: Int) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 6) { rate(share, of: known) }
            VStack(alignment: .leading, spacing: 0) { rate(share, of: known) }
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private func rate(_ share: Double, of known: Int) -> some View {
        Text(Format.percent(share)).font(.title.bold().monospacedDigit()).contentTransition(.numericText())
        Text("vào, trong \(known) cú rõ kết quả").font(.subheadline).foregroundStyle(Palette.faint)
    }

    private func counts(_ tally: OutcomeTally) -> some View {
        CountGrid {
            ForEach(ShotOutcome.buttons, id: \.self) { outcome in
                cell(outcome.title, tally.counts[outcome] ?? 0, .recorded(outcome)) { OutcomeMark(outcome) }
            }
            if tally.missing > 0 { cell("Chưa ghi", tally.missing, .missing) { OutcomeMark(nil) } }
        }
    }

    @ViewBuilder private func cell<Mark: View>(_ title: String, _ count: Int, _ result: StrokeFilter.Result, @ViewBuilder mark: () -> Mark) -> some View {
        let cell = CountCell(title: title, count: count, mark: mark)
        if count == 0 { cell } else {
            NavigationLink {
                StrokeListView(title: title, model: model, filter: StrokeFilter(results: [result]))
            } label: { cell }
                .buttonStyle(.plain)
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
