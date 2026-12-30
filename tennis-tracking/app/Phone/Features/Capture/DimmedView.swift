import SwiftUI

/// The screen while it is switched off to stay cool: black, or what the player must know.
@MainActor
struct DimmedView: View {
    let state: FilmingState
    let now: Date
    let onWake: () -> Void

    var body: some View {
        let scene = state.scene(at: now)
        VStack(spacing: Space.l) {
            if let signal = scene.loud {
                AlarmView(signal: signal, remark: state.stillFilming(at: now)) { EmptyView() }
            } else {
                Spacer(minLength: 0)
                quiet(scene)
                Spacer(minLength: 0)
            }
            if isBlack(scene) {
                if let line = state.senses?.shortLine { Text(line).font(.footnote).foregroundStyle(Palette.onNightFaint) }
                Color.clear.accessibilityElement().accessibilityLabel(wakeText(scene))
            } else {
                Text(wakeText(scene)).font(.headline).multilineTextAlignment(.center)
            }
        }
        .padding(Space.xl)
        .fieldScreen(scene.loud?.background ?? .black)
        .contentShape(Rectangle())
        .onTapGesture(perform: onWake)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { onWake() }
    }

    /// Next to a warning alone, nobody could tell whether the phone still films.
    private func wakeText(_ scene: FilmingScene) -> String {
        if case .filming = scene { return "Vẫn đang quay. Chạm để sáng lại" }
        return "Chạm để sáng lại"
    }

    private func isBlack(_ scene: FilmingScene) -> Bool {
        if case .filming(let prompt, _) = scene { return state.warning == nil && state.moveText == nil && (prompt == nil || prompt == .clap) }
        return false
    }

    @ViewBuilder private func quiet(_ scene: FilmingScene) -> some View {
        VStack(spacing: Space.m) {
            if scene == .paused {
                Label("Đang tạm dừng", systemImage: "pause.fill").font(.title2.bold())
                Text(state.pausedText)
            }
            if case .filming(.waitForWatch(let signal), _) = scene {
                ForEach(signal.problems) { problem in
                    Text(problem.title).font(.title2.bold())
                    Text(problem.text)
                }
            }
            if let warning = state.warning { Label(warning, systemImage: Severity.warning.symbol).font(.headline).foregroundStyle(Palette.nightAmber) }
            if scene != .paused, let text = state.moveText { Text(text).font(.headline) }
        }
        .font(.subheadline)
        .multilineTextAlignment(.center)
    }
}
