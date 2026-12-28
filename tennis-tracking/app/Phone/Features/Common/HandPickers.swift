import SwiftUI
import TennisCore

/// Which hand holds the racket and which wears the Watch. Left stands on the left.
@MainActor
struct HandPickers: View {
    @Binding var racket: Hand
    @Binding var watch: Hand
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        picker("Tay cầm vợt", $racket)
        picker("Tay đeo Watch", $watch)
        if racket != watch { Notice(.info, text: HandText.otherWrist) }
    }

    private func picker(_ title: String, _ hand: Binding<Hand>) -> some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Space.s) {
                    Text(title)
                    choice(title, hand)
                }
            } else {
                HStack {
                    Text(title)
                    Spacer(minLength: Space.m)
                    choice(title, hand).fixedSize()
                }
            }
        }
        .frame(minHeight: Touch.small)
    }

    private func choice(_ title: String, _ hand: Binding<Hand>) -> some View {
        Picker(title, selection: hand) {
            Text("Trái").tag(Hand.left)
            Text("Phải").tag(Hand.right)
        }
        .pickerStyle(.segmented)
        .labelsHidden()
    }
}
