import SwiftUI

/// A bulb, not a tick: nobody has shown yet that it helps.
@MainActor
struct PracticeCard: View {
    let suggestion: PracticeSuggestion

    var body: some View {
        Card {
            AnswerHeading(question: PracticeSuggestion.question, headline: suggestion.title, symbol: "lightbulb.fill", tint: Palette.warning)
            Text(PracticeSuggestion.caution).font(.subheadline)
            NavigationLink { TrialEditor(suggestion.trial) } label: { Text("Thử cách này") }.buttonStyle(.secondary)
            MoreText([suggestion.detail], title: "Tập thế nào")
        }
    }
}
