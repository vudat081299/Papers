import SwiftUI
import TennisCore

/// The end of a walk: what the taps have brought, and what to do next.
@MainActor
struct OutcomeWalkEnd<Misses: View>: View {
    /// The last tap, or all that was said to have gone in; `nil` when there is nothing to take back.
    let undo: String?
    let onUndo: () -> Void
    let title: String
    let tally: OutcomeTally
    /// Of the session, a kind at a time; only the ones with a share.
    var rates: [KindRate] = []
    let note: String
    /// On the way to the next advice.
    let goal: AdviceGoal?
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
            if undo != nil { PagePart { WalkUndo(text: undo, onUndo: onUndo) } }
            PagePart("Tiếp theo", isFirst: tally.recorded == 0) {
                if !note.isEmpty { Text(note).font(.subheadline) }
                if let goal { GoalBar(title: "Cú rõ kết quả, tới lần tính lời khuyên sau", done: goal.done, goal: goal.next) }
                next.padding(.top, Space.xs)
            }
        }
        .tint(Palette.accent)
    }

    private var answer: String {
        if tally.recorded == 0 { return "Không còn cú nào cần chấm" }
        let words = rates.prefix(2).compactMap { rate in rate.share.map { "\(rate.kind.title) vào \(Format.percent($0))" } }
        return words.isEmpty ? "Đã chấm \(tally.recorded) cú" : words.joined(separator: ", ")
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
