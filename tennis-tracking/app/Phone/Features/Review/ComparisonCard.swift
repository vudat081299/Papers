import SwiftUI
import TennisCore

/// This session next to the player's own earlier ones of the same drill.
@MainActor
struct ComparisonCard: View {
    let model: ReviewModel
    let onNameDrill: () -> Void
    @State private var comparisons: [SessionComparison]?

    private struct Basis: Equatable {
        let rows: [ShotRow]
        let drill: String?
    }

    var body: some View {
        Card("So với các buổi trước") {
            if let comparisons { content(comparisons) } else { ProgressView().frame(maxWidth: .infinity) }
        } trailing: {
            if let comparisons, comparisons.contains(where: { !$0.earlier.isEmpty }) {
                MoreText(reading(comparisons), title: "Cách so").padding(.vertical, -Space.m)
            }
        }
        .task(id: Basis(rows: model.rows, drill: model.bundle?.info.drill)) {
            let sessions = await model.app.allRows()
            comparisons = SessionComparison.make(current: model.sessionID, sessions: sessions)
        }
    }

    @ViewBuilder private func content(_ comparisons: [SessionComparison]) -> some View {
        let drawn = comparisons.filter { !$0.earlier.isEmpty }
        if comparisons.isEmpty {
            note("App chỉ so các buổi cùng một bài tập, vì đổi bài thì con số cũng đổi.")
            Button("Đặt tên bài tập", action: onNameDrill).buttonStyle(.secondary)
        } else if drawn.isEmpty {
            note("Chưa có buổi trước cùng bài đủ \(TennisConfig.unusualMinStrokes) cú để so.")
        } else {
            VStack(alignment: .leading, spacing: Space.xl) {
                ForEach(drawn) { comparison in
                    VStack(alignment: .leading, spacing: Space.xs) {
                        Text(comparison.metric.title).font(.subheadline.weight(.semibold))
                        note(comparison.headline)
                        ComparisonChart(comparison: comparison).padding(.top, Space.xs)
                    }
                }
            }
        }
    }

    private func note(_ text: String) -> some View {
        Text(text).font(.subheadline).foregroundStyle(Palette.faint)
    }

    private func reading(_ comparisons: [SessionComparison]) -> [String] {
        ["Mỗi chấm là một buổi cùng bài tập “\(model.bundle?.info.drill ?? "")”. Đường đứt ngang là mức giữa của các buổi trước."]
            + comparisons.map { "\($0.metric.title): \($0.sentence)" }
    }
}
