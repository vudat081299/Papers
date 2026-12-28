import SwiftUI

/// What counts as in, always in sight where results are recorded; the rest of the rules one tap away.
@MainActor
struct OutcomeRuleLine: View {
    /// Explanations of the screen around it, before or after the rules.
    var first = ""
    var last = ""

    var body: some View {
        HStack(spacing: Space.m) {
            Text(OutcomeRules.short).font(.footnote).foregroundStyle(Palette.faint).frame(maxWidth: .infinity, alignment: .leading)
            MoreText([first] + OutcomeRules.paragraphs + [last], title: "Cách ghi").fixedSize(horizontal: true, vertical: false)
        }
    }
}
