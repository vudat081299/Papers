import SwiftUI

/// A question, its answer in a few words and a small picture. It opens the fuller picture.
@MainActor
struct QuestionRow: View {
    let question: PlayerQuestion
    @Environment(\.dynamicTypeSize) private var typeSize
    private static let pictureWidth: CGFloat = 112

    var body: some View {
        NavigationLink { QuestionPage(question: question) } label: {
            HStack(spacing: Space.m) {
                if typeSize.isAccessibilitySize {
                    VStack(alignment: .leading, spacing: Space.m) {
                        words
                        picture
                    }
                } else {
                    words
                    picture
                }
                Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
            }
            .padding(.vertical, Space.m)
            .frame(minHeight: Touch.small)
            .contentShape(Rectangle())
            .accessibilityElement(children: .combine)
        }
        .buttonStyle(.plain)
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(question.question).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            Text(question.answer).font(.headline).foregroundStyle(question.isWaiting ? Palette.faint : Palette.ink)
            Text(question.scope).font(.caption.weight(.medium)).foregroundStyle(Palette.faint)
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private var picture: some View {
        if let picture = question.picture { SmallPicture(picture: picture).frame(width: Self.pictureWidth) }
    }
}
