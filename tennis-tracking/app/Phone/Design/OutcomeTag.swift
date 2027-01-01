import SwiftUI
import TennisCore

/// The result of one stroke at the end of its row.
@MainActor
struct OutcomeTag: View {
    let outcome: ShotOutcome

    var body: some View {
        HStack(spacing: Space.xs) {
            Text(outcome.title)
            Image(systemName: outcome.symbol).font(.caption.weight(.bold))
        }
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(outcome.ink)
        .fixedSize()
    }
}
