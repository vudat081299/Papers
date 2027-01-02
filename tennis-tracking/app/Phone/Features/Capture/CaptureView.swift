import SwiftUI
import TennisCore

/// Filming from the first look through the camera to the closed file. Turns the model into values for the screens, and taps into calls.
@MainActor
struct CaptureView: View {
    @State private var model: CaptureModel
    @State private var isTuning = false
    @State private var marking: Marking?
    /// The picture for it is being made.
    @State private var isOpeningLines = false
    @State private var films: [ClosedFilm] = []
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    private let onFinished: (String) -> Void

    /// `trialID`: its next block is chosen from the start.
    init(app: AppModel, trialID: String? = nil, onFinished: @escaping (String) -> Void) {
        _model = State(initialValue: CaptureModel(app: app, trialID: trialID))
        self.onFinished = onFinished
    }

    var body: some View {
        // Ticks for the clock, and because a Watch that falls silent must stop being shown as ready or recording.
        TimelineView(.periodic(from: .now, by: 1)) { context in screen(now: context.date) }
            .preferredColorScheme(.dark)
            .task { if model.phase == .preparing { await model.open() } }
            .onDisappear {
                // The calibration cover may count as leaving; the camera must stay as it is behind it.
                if marking == nil { model.close() }
            }
            .fullScreenCover(item: $marking, onDismiss: { model.moves.goOn() }) { marking in
                MarkingView(marking: marking) { record in
                    Task { await model.useCalibration(record, on: marking.still) }
                }
            }
            .sheet(isPresented: Binding(get: { !films.isEmpty }, set: { if !$0 { films = [] } })) { ClosedFilmView(films: films) }
            // The Watch ended the pause, or the film: what the player has to see next lies behind that page.
            .onChange(of: model.isPaused) { if !model.isPaused { films = [] } }
            .sheet(isPresented: $isTuning) { CaptureOptionsSheet(settings: model.app.settings, level: model.senses?.level) }
            .onChange(of: model.app.settings.capture) { model.useOptions() }
            .onChange(of: scenePhase) { _, phase in
                switch phase {
                case .background: model.leftApp()
                case .active:
                    model.act(.touched)
                    model.keeper.cameBack()
                // Brightness belongs to the whole phone, so give it back as soon as something covers the app.
                default: model.picture.setDimmed(false)
                }
            }
            .errorAlert("Có lỗi", message: $model.error)
            .interactiveDismissDisabled(model.isBusy)
            .persistentSystemOverlays(model.isRecording ? .hidden : .automatic)
    }

    @ViewBuilder private func screen(now: Date) -> some View {
        switch model.phase {
        case .denied(let camera): problem(camera ? .noCameraAccess : .noMicrophoneAccess)
        case .failed(let text): problem(.failed(text))
        case .finished(let finished):
            FinishedView(state: model.afterStop(finished, now: now)) {
                onFinished(model.currentID(of: finished))
                dismiss()
            } onStopWatch: {
                Task { await model.stopWatch() }
            } onNext: {
                Task { await model.prepareNext() }
            } onReopen: {
                Task { await model.reopen() }
            }
            .task(id: model.currentID(of: finished)) { await model.findLastFilm() }
        case .preparing, .ready, .starting, .recording, .finishing:
            CameraScreen(stage: model.isBusy ? .filming(model.filming()) : .setup(model.setup(now: now)), now: now,
                         calibration: model.camera.calibration, isDimmed: model.picture.isDimmed, act: act) {
                CameraPreview(model: model)
            }
            .onChange(of: now) {
                // Behind another page, or something of the system, the screen is in use.
                if scenePhase == .active, marking == nil, films.isEmpty, model.error == nil { model.restScreen(now: now) } else { model.act(.touched) }
            }
        }
    }

    private func problem(_ problem: CameraProblemView.Problem) -> some View {
        CameraProblemView(problem: problem) { Task { await model.open() } } onClose: { dismiss() }
    }

    private func act(_ action: CaptureAction) {
        switch action {
        case .close: dismiss()
        case .markLines: openLines(fromLast: false)
        case .lookAtOldLines: openLines(fromLast: true)
        case .lookBack:
            Task {
                let closed = await model.closedFilms()
                if model.isPaused { films = closed }
            }
        case .tune: isTuning = true
        default: model.act(action)
        }
    }

    /// One at a time: a second picture would throw away what is marked on the first.
    private func openLines(fromLast: Bool) {
        guard !isOpeningLines, marking == nil else { return }
        isOpeningLines = true
        Task {
            marking = await model.marking(fromLast: fromLast)
            isOpeningLines = false
        }
    }
}
