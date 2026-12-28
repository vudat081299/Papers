import SwiftUI

/// The small question and the large answer that every card of this screen starts with.
@MainActor
struct AnswerHeading: View {
    let question: String
    let headline: String
    var symbol: String?
    var tint: Color = Palette.faint

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(question).font(.subheadline).foregroundStyle(Palette.faint)
            HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                if let symbol { Image(systemName: symbol).foregroundStyle(tint).accessibilityHidden(true) }
                Text(headline)
            }
            .font(.title2.bold())
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}
