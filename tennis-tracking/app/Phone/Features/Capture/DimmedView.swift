import SwiftUI

/// The screen while it is switched off to stay cool: black while it films, or what the player must know.
@MainActor
struct DimmedView: View {
    let state: FilmingState
    let now: Date
    let onWake: () -> Void

    var body: some View {
        let scene = state.scene(at: now)
        VStack(spacing: Space.l) {
            if let signal = stopped(scene) {
                AlarmView(signal: signal, remark: nil) { EmptyView() }
            } else {
                Spacer(minLength: 0)
                quiet(scene)
                Spacer(minLength: 0)
            }
            if isBlack(scene) {
                if let line = state.darkLine(at: now) { Text(line).smallPrint(Palette.onNightFaint) }
                Color.clear.accessibilityElement().accessibilityLabel(wakeText(scene))
            } else {
                Text(wakeText(scene)).font(.headline).multilineTextAlignment(.center)
            }
        }
        .padding(Space.xl)
        .fieldScreen(stopped(scene)?.background ?? .black)
        .contentShape(Rectangle())
        .onTapGesture(perform: onWake)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { onWake() }
    }

    /// Only a camera that does not film is worth a bright screen.
    private func stopped(_ scene: FilmingScene) -> CourtSignal? { state.pause == nil ? nil : scene.loud }

    private func wakeText(_ scene: FilmingScene) -> String {
        switch scene {
        case .filming, .doubt: return "Vẫn đang quay. Chạm để sáng lại"
        case .alarm where state.pause == nil: return "Vẫn đang quay. Chạm để sáng lại"
        case .alarm, .busy, .paused: return "Chạm để sáng lại"
        }
    }

    private func isBlack(_ scene: FilmingScene) -> Bool {
        switch scene {
        case .filming(let prompt, _): return prompt == nil || prompt == .clap
        case .alarm, .doubt: return state.pause == nil
        case .busy, .paused: return false
        }
    }

    @ViewBuilder private func quiet(_ scene: FilmingScene) -> some View {
        VStack(spacing: Space.m) {
            if scene == .paused {
                Label("Đang tạm dừng", systemImage: "pause.fill").font(.title2.bold())
                Text(state.pausedText)
            }
            if !isBlack(scene), let warning = state.warning {
                Label(warning, systemImage: Severity.warning.symbol).font(.headline).foregroundStyle(Palette.nightAmber)
            }
            if case .filming(.waitForWatch(let signal), _) = scene {
                ForEach(signal.problems) { problem in
                    Text(problem.title).font(.title2.bold())
                    Text(problem.text)
                }
            }
        }
        .font(.subheadline)
        .multilineTextAlignment(.center)
    }
}
