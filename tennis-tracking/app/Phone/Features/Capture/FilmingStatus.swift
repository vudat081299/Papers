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
            if let text = state.moveText {
                moved(text)
            } else {
                Button { act(.markLines) } label: {
                    FieldPill(state.hasLines ? "Máy xê dịch? Đánh dấu lại vạch" : "Đánh dấu vạch sân").frame(minHeight: Touch.small).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
            // Last: it is long, and nothing on it waits for the player.
            if let senses = state.senses { SensePanel(state: senses, act: act) }
        }
    }

    private func moved(_ text: String) -> some View {
        VStack(alignment: .leading, spacing: Space.s) {
            Text(text).font(.subheadline.weight(.semibold)).foregroundStyle(.white).fixedSize(horizontal: false, vertical: true)
            // Nothing is urgent, so none of them is the bright one.
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Space.s) { moveButtons(isRow: true) }
                VStack(spacing: Space.s) { moveButtons(isRow: false) }
            }
        }
        .padding(Space.m)
        .background(Palette.scrimPanel, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        .accessibilityElement(children: .contain)
    }

    @ViewBuilder private func moveButtons(isRow: Bool) -> some View {
        if state.hasLines {
            Button { act(.keepLines) } label: { Text("Vạch vẫn khớp").fixedSize(horizontal: isRow, vertical: false) }.buttonStyle(.fieldGlass)
        }
        Button { act(.markLines) } label: { Text(state.hasLines ? "Đánh dấu lại" : "Đánh dấu ngay").fixedSize(horizontal: isRow, vertical: false) }
            .buttonStyle(.fieldGlass)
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
