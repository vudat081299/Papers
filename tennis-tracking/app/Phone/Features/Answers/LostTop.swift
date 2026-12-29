import SwiftUI
import TennisCore

/// The dark top of the answers page: where the most balls are lost, or what is still missing to know it.
@MainActor
struct LostTop: View {
    let answer: LostAnswer

    var body: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            HeroTitle(LostAnswer.question, answer.headline)
            switch answer.state {
            case .waiting(let goal):
                ZStack {
                    GoalRing(share: goal.share)
                    RingNumber(Format.count(goal.done), "trên \(goal.goal) \(goal.unit)").frame(maxWidth: 160)
                }
                .frame(maxWidth: 287)
                .frame(maxWidth: .infinity)
            case .found(let cell):
                RateColumns(columns: [.init(title: cell.title, strokes: cell.strokes, missed: cell.rate)]
                    + (cell.otherRate.map { [.init(title: cell.others, strokes: cell.otherStrokes, missed: $0)] } ?? []))
            case .nothing(let strokes, let misses): ComparedCounts(strokes: strokes, misses: misses)
            }
            Text(answer.scope).font(.footnote.weight(.medium)).foregroundStyle(Palette.onNightFaint).fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, Space.page)
        .padding(.top, Space.xs)
    }
}

/// How much was compared. No rate: the app has seen no difference.
@MainActor
private struct ComparedCounts: View {
    let strokes: Int
    let misses: Int

    var body: some View {
        LargeTextStack(spacing: 9) {
            box(strokes, "cú đã so")
            box(misses, "cú hỏng")
        }
    }

    private func box(_ count: Int, _ title: String) -> some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(Format.count(count)).font(.largeTitle.bold().monospacedDigit())
            Text(title).font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
        }
        .padding(Space.l)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.nightGlass, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
        .accessibilityElement(children: .combine)
    }
}
