import SwiftUI
import TennisCore

/// One result as it looks in a `SplitBar`, small.
@MainActor
struct OutcomeMark: View {
    let outcome: ShotOutcome?
    @ScaledMetric private var side: CGFloat = 14

    init(_ outcome: ShotOutcome?) { self.outcome = outcome }

    var body: some View {
        SwatchBox(Swatch(outcome)).frame(width: side, height: side).accessibilityHidden(true)
    }
}
