import SwiftUI
import TennisCore

/// The end of a walk: what the taps have brought, and what to do next.
@MainActor
struct OutcomeWalkEnd<Misses: View>: View {
    let title: String
    let tally: OutcomeTally
    let note: String
    /// Strokes on the way to the next answer.
    let goal: (done: Int, total: Int)?
    /// Strokes of other kinds that wait for a result.
    let others: Int
    let onOthers: () -> Void
    let onClose: () -> Void
    @ViewBuilder let misses: Misses

    var body: some View {
        HeroPage {
            HeroTitle(title, answer).padding(.horizontal, Space.page).padding(.vertical, Space.l)
        } content: {
            if tally.recorded > 0 {
                PagePart(isFirst: true) {
                    SplitBar.outcomes(tally.counts, missing: tally.missing)
                    ChipFlow(spacing: Space.xl) { ForEach(ShotOutcome.buttons, id: \.self) { count($0) } }
                }
            }
            PagePart("Tiếp theo", isFirst: tally.recorded == 0) {
                if !note.isEmpty { Text(note).font(.subheadline) }
                if let goal { GoalBar(title: "Tới lần tính sau", done: goal.done, goal: goal.total) }
                next.padding(.top, Space.xs)
            }
        }
        .tint(Palette.accent)
    }

    private var answer: String {
        if tally.recorded == 0 { return "Không còn cú nào cần chấm" }
        return tally.rate.share.map { "\(Format.percent($0)) vào sân" } ?? "Đã chấm \(tally.recorded) cú"
    }

    @ViewBuilder private var next: some View {
        if !tally.misses.isEmpty {
            NavigationLink { misses } label: { Label("Xem lại \(tally.misses.count) cú hỏng", systemImage: "play.fill") }.buttonStyle(.primary)
        }
        if others > 0 { Button("Chấm \(others) cú khác", action: onOthers).buttonStyle(.secondary) }
        if tally.misses.isEmpty { Button("Đóng", action: onClose).buttonStyle(.primary) }
    }

    @ViewBuilder private func count(_ outcome: ShotOutcome) -> some View {
        if let count = tally.counts[outcome] {
            VStack(alignment: .leading, spacing: 0) {
                Text("\(count)").font(.title2.bold().monospacedDigit())
                Text(outcome.title.lowercased()).font(.footnote).foregroundStyle(Palette.faint)
            }
            .accessibilityElement(children: .combine)
        }
    }
}
