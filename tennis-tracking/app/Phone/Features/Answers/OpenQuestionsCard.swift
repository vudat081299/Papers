import SwiftUI

/// Questions the app cannot answer yet, each with what it waits for.
@MainActor
struct OpenQuestionsCard: View {
    struct Question: Identifiable {
        let text: String
        let need: String
        var id: String { text }
    }

    let questions: [Question]

    var body: some View {
        Card("Chưa trả lời được") {
            ForEach(questions) { question in
                VStack(alignment: .leading, spacing: 2) {
                    Text(question.text).font(.subheadline.weight(.semibold))
                    Text(question.need).font(.subheadline).foregroundStyle(Palette.faint)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}
