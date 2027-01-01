import SwiftUI
import TennisCore

/// Which hand holds the racket and which wears the Watch. Left stands on the left.
@MainActor
struct HandPickers: View {
    @Binding var racket: Hand
    @Binding var watch: Hand
    var title: String?
    var footer: String?
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(spacing: Space.s) {
            CardFrame(title, footer: footer) {
                picker("Tay cầm vợt", "figure.tennis", Palette.signJade, $racket)
                picker("Tay đeo Watch", "applewatch", Palette.signGrey, $watch)
            }
            if racket != watch { Notice(.info, text: HandText.otherWrist) }
        }
    }

    private func picker(_ title: String, _ symbol: String, _ tint: Color, _ hand: Binding<Hand>) -> some View {
        SignRow(symbol: symbol, tint: tint) {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Space.s) {
                    Text(title).rowName()
                    choice(title, hand)
                }
            } else {
                HStack(spacing: Space.s) {
                    Text(title).rowName()
                    Spacer(minLength: 0)
                    choice(title, hand).fixedSize()
                }
            }
        }
    }

    private func choice(_ title: String, _ hand: Binding<Hand>) -> some View {
        Choice(title, [(.left, "Trái"), (.right, "Phải")], selection: hand)
    }
}
