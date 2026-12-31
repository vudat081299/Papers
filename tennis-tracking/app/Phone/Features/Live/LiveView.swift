import SwiftUI
import TennisCore

/// The wrist on the iPhone while the Watch records, without a camera. Turns the model into values for the screen, and taps into calls.
@MainActor
struct LiveView: View {
    @State private var model: LiveModel
    @State private var asksToStop = false
    @State private var showsAccount = false
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    private let cloud: CloudCenter
    private let onOpenSession: (String) -> Void

    init(app: AppModel, onOpenSession: @escaping (String) -> Void) {
        _model = State(initialValue: LiveRehearsal.model(app) ?? LiveModel(app: app))
        cloud = app.cloud
        self.onOpenSession = onOpenSession
    }

    var body: some View {
        // Ticks because silence, too, has to be said.
        TimelineView(.periodic(from: .now, by: 0.5)) { _ in
            LiveScreen(state: state, act: act) { LiveCurve(model: model) }
        }
        .task { await model.open() }
        .onDisappear { model.close() }
        .onChange(of: scenePhase) { _, phase in
            switch phase {
            case .background: model.leave()
            case .active: model.comeBack()
            // Something of the system lies over it for a moment.
            default: break
            }
        }
        .sheet(isPresented: $showsAccount) {
            NavigationStack {
                AccountView(cloud: cloud).toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Đóng") { showsAccount = false } }
                }
            }
        }
        .confirmationDialog("Dừng ghi?", isPresented: $asksToStop, titleVisibility: .visible) {
            Button("Stop", role: .destructive) { Task { await model.stop() } }
            Button("Không dừng", role: .cancel) {}
        } message: {
            Text("Watch dừng ghi và gửi nốt phần cuối sang iPhone.")
        }
        .preferredColorScheme(.dark)
        .persistentSystemOverlays(.hidden)
    }

    private var state: LiveState {
        var state = model.state()
        state.isMadeUp = LiveRehearsal.isOn
        return state
    }

    private func act(_ action: LiveScreenAction) {
        switch action {
        case .close: dismiss()
        case .start: Task { await model.start() }
        case .stop: asksToStop = true
        case .account: showsAccount = true
        case .openSession:
            if let id = model.session?.sessionID { onOpenSession(id) }
            dismiss()
        }
    }
}

/// The curve of the running model, drawn anew for every frame of the display.
@MainActor
private struct LiveCurve: View {
    let model: LiveModel

    var body: some View {
        // Still until there is a wrist to draw.
        TimelineView(.animation(paused: model.picture.isEmpty)) { _ in
            LiveCurvePicture(samples: model.picture, hits: model.hits, right: model.picture.isEmpty ? nil : model.playhead.time(at: model.now()), top: model.top)
        }
    }
}
