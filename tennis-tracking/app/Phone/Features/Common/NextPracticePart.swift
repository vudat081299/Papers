import SwiftUI
import TennisCore

/// What to try next time, why, and the trial that would tell whether it helps.
@MainActor
struct NextPracticePart: View {
    let practice: NextPractice
    /// Strokes with a clear result, while it is too early to know.
    let needed: Int
    var isFirst = false
    /// The page has no other filled button.
    var isMain = true

    var body: some View {
        if let suggestion = PracticeSuggestion(practice) {
            PagePart(suggestion.title, isFirst: isFirst) {
                Text(suggestion.attempt.newWay + ".").font(.subheadline)
                Text(suggestion.evidence).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
                let link = NavigationLink("Tạo phiên thử") { TrialEditor(suggestion.trial) }
                if isMain { link.buttonStyle(.primary) } else { link.buttonStyle(.secondary) }
            }
        } else {
            PagePart("Buổi tới tập gì", isFirst: isFirst) {
                Text(PracticeSuggestion.instead(practice, needed: needed)).font(.subheadline)
            }
        }
    }
}
