import SwiftUI

/// One question with its larger pictures and how the answer was worked out.
@MainActor
struct QuestionPage: View {
    let question: PlayerQuestion

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                heading.padding(.bottom, Space.l)
                ForEach(question.page.figures.indices, id: \.self) { index in
                    let figure = question.page.figures[index]
                    PagePart(figure.title, remark: figure.remark) { LargePicture(picture: figure.picture) }
                }
                PagePart("Cách tính") {
                    ForEach(question.page.explanation, id: \.self) { Text($0).font(.subheadline) }
                }
            }
            .foregroundStyle(Palette.ink)
            .padding(Space.page)
        }
        .screenBackground()
        .bandNavigation(question.subject.title)
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(question.subject.question).font(.subheadline.weight(.medium)).foregroundStyle(Palette.faint)
            Text(question.answer).font(.title.bold()).accessibilityAddTraits(.isHeader)
            Text(question.scope).font(.subheadline).foregroundStyle(Palette.faint)
        }
        .fixedSize(horizontal: false, vertical: true)
    }
}
