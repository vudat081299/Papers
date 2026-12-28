import SwiftUI
import TennisCore

@MainActor
struct HandPickers: View {
    @Binding var racket: Hand
    @Binding var watch: Hand

    var body: some View {
        Picker("Tay cầm vợt", selection: $racket) {
            Text("Tay phải").tag(Hand.right)
            Text("Tay trái").tag(Hand.left)
        }
        Picker("Tay đeo Watch", selection: $watch) {
            Text("Tay phải").tag(Hand.right)
            Text("Tay trái").tag(Hand.left)
        }
        if racket != watch {
            Notice(level: .info, text: HandText.otherWrist)
        }
    }
}
