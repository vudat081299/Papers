import SwiftUI

/// The block of a trial beside the picture: which way now, its cue, the one button.
@MainActor
struct TurnView: View {
    let turn: TrialTurn
    let act: (CaptureAction) -> Void

    var body: some View {
        ViewThatFits(in: .vertical) {
            VStack(alignment: .leading, spacing: Space.l) {
                TurnText(turn: turn)
                button
                rest
                Spacer(minLength: 0)
            }
            VStack(alignment: .leading, spacing: Space.m) {
                PanelScroll {
                    TurnText(turn: turn)
                    rest
                }
                button
            }
        }
        .foregroundStyle(.white)
    }

    private var button: some View { Button(turn.button) { act(turn.action) }.buttonStyle(.field) }

    private var rest: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            Text(turn.hint).smallPrint(Palette.onNightFaint)
            Text(turn.nextText).font(.subheadline.weight(.semibold))
        }
        .fixedSize(horizontal: false, vertical: true)
    }
}

@MainActor
struct TurnText: View {
    let turn: TrialTurn

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(turn.heading).font(.subheadline.weight(.medium).monospacedDigit()).foregroundStyle(Palette.onNightFaint)
            Text(turn.cue.title).bigTitle()
            Text(turn.cue.way).font(.headline.weight(.medium))
        }
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}
