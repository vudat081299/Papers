import SwiftUI

/// The name of a field stays in sight while it is filled in.
@MainActor
struct FieldFrame<Input: View>: View {
    let title: String
    let input: Input

    init(_ title: String, @ViewBuilder input: () -> Input) {
        self.title = title
        self.input = input()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            // The field says the same to VoiceOver.
            Text(title).smallPrint().accessibilityHidden(true)
            input.inputField()
        }
    }
}
