import SwiftUI

/// Over the picture: does the Watch record, and how long can the phone go on.
@MainActor
struct FilmingStatus: View {
    let state: FilmingState
    let scene: FilmingScene
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: Space.m) {
                watch
                Spacer(minLength: 0)
                supply
            }
            VStack(alignment: .leading, spacing: Space.s) {
                watch
                supply
            }
        }
    }

    @ViewBuilder private var supply: some View {
        // Next to a block there is no room for it; `FilmingNotes` has it then.
        if scene.turn == nil, let supply = state.supply { FieldPill(supply) }
    }

    @ViewBuilder private var watch: some View {
        switch scene {
        case .busy(let text): FieldPill(text)
        case .filming(.waitForWatch(let signal), _):
            FieldPill(text: signal.problems.first?.title ?? "") { Image(systemName: "applewatch.slash").foregroundStyle(Palette.nightAmber).accessibilityHidden(true) }
        case .filming:
            FieldPill(text: state.watch == nil ? "Đang quay, không có Watch" : "Watch đang ghi") {
                Image(systemName: "circle.fill").font(.caption).foregroundStyle(Palette.recording)
                    .symbolEffect(.pulse, isActive: !reduceMotion).accessibilityHidden(true)
            }
        case .paused, .alarm, .doubt: EmptyView()
        }
    }
}

/// What the player should do or know, the most pressing first.
@MainActor
struct FilmingNotes: View {
    let state: FilmingState
    let scene: FilmingScene
    let act: (CaptureAction) -> Void

    var body: some View {
        prompt
        if let warning = state.warning { FieldPill(text: warning) { warningMark } }
        if state.isOnWrongWrist { FieldPill(HandText.otherWrist) }
        if case .separate = state.watch { FieldPill("Watch ghi thành phiên riêng. App sẽ ghép hai bản ghi sau.") }
        if scene.turn != nil, let supply = state.supply { FieldPill(supply) }
        if state.stage == .filming {
            if let senses = state.senses { SensePanel(state: senses, act: act) }
            Button("Máy xê dịch? Đánh dấu lại vạch") { act(.markLines) }
                .buttonStyle(.text(.white))
                .shadow(color: Palette.scrim, radius: 4)
        }
    }

    @ViewBuilder private var prompt: some View {
        switch scene {
        case .filming(.waitForWatch(let signal), _):
            FieldPrompt("Chờ viền xanh rồi hãy chơi")
            ForEach(signal.problems) { FieldPill($0.text) }
        case .filming(.clap, _):
            FieldPrompt("Vỗ tay ba cái trước máy")
            ClapRhythm()
                .padding(Space.m)
                .background(Palette.scrimPanel, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        case .busy, .filming, .paused, .alarm, .doubt: EmptyView()
        }
    }

    private var warningMark: some View {
        Image(systemName: Severity.warning.symbol).foregroundStyle(Palette.nightAmber).accessibilityHidden(true)
    }
}
