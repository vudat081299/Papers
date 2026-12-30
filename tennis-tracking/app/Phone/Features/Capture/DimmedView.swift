import SwiftUI

/// The screen while it is switched off to stay cool: almost nothing, or the alarm.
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
            Text("Chạm để sáng lại").font(.headline)
        }
        .padding(Space.xl)
        .fieldScreen(scene.loud?.background ?? .black)
        .edgeFrame(scene.rim)
        .contentShape(Rectangle())
        .onTapGesture(perform: onWake)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { onWake() }
    }

    @ViewBuilder private func quiet(_ scene: FilmingScene) -> some View {
        VStack(spacing: Space.m) {
            HStack(spacing: Space.m) {
                if scene == .paused { Image(systemName: "pause.fill") } else { RecordMark() }
                Text(scene == .paused ? "Đang tạm dừng" : "Vẫn đang quay")
            }
            .font(.title2.bold())
            if scene == .paused { Text(state.pausedText) }
            if case .filming(.waitForWatch(let signal), _) = scene {
                ForEach(signal.problems) { problem in
                    Text(problem.title).font(.title2.bold())
                    Text(problem.text)
                }
            }
            if let warning = state.warning { Label(warning, systemImage: Severity.warning.symbol).font(.headline).foregroundStyle(Palette.nightAmber) }
            if scene != .paused, let text = state.moveText { Text(text).font(.headline) }
            if scene != .paused { Text("Đừng khoá máy, khoá là ngừng quay") }
        }
        .font(.subheadline)
        .multilineTextAlignment(.center)
    }
}
