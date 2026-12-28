// Like the model, not part of the tests that run without Apple's frameworks.
import AVFoundation
import TennisCore

/// What the screens draw, as plain values.
extension CaptureModel {
    func setup(now: Date = Date()) -> SetupState {
        var state = SetupState(watch: app.link.line(now: now))
        state.isCameraReady = phase == .ready
        state.isLandscape = picture.isLandscape
        state.safety = monitor.verdict
        state.corner = corner
        state.racketHand = app.settings.racketHand
        state.lens = lens
        state.hasLensChoice = CaptureEngine.hasUltraWide
        state.framing = camera.framing
        state.isCheckingFraming = camera.isCheckingFraming
        state.lines = camera.calibration.map(LinesFit.init)
        state.isFocusLocked = camera.isLocked
        if watch.healthIsRefused { state.watchAdvice.append(WatchLauncher.refusedText) }
        if isOnWrongWrist { state.watchAdvice.append(HandText.otherWrist + " " + HandText.howToChange) }
        state.hasConsent = consentGiven
        state.drill = drill
        state.recentDrills = SetupState.recentDrills((app.sessions ?? []).map(\.info.drill))
        state.trials = openTrials.map { SetupState.TrialChoice(id: $0.id, name: $0.name) }
        state.trialID = blocks.current?.trial.id
        state.turn = blocks.turn
        return state
    }

    func filming() -> FilmingState {
        var state = FilmingState(watch: watch.verdict)
        state.stage = phase == .recording ? .filming : phase == .starting ? .starting : .finishing
        state.startedAt = recording?.startedAt
        state.pause = keeper.pause
        state.watchHasRecorded = watch.hasRecorded
        state.isWatchMissing = watch.isMissing
        state.isCallingWatch = watch.isCalling
        state.watchSince = watch.recordsSince
        state.isOnWrongWrist = isOnWrongWrist
        state.turn = blocks.turn
        if case .warn(let text) = monitor.verdict { state.warning = text }
        state.battery = monitor.conditions.battery
        state.minutesLeft = monitor.conditions.freeBytes.map(CaptureSafety.minutesLeft)
        state.droppedFrames = recording?.dropped ?? 0
        return state
    }

    func afterStop(_ finished: Finished) -> FinishedState {
        let id = currentID(of: finished)
        let length = app.sessions?.first { $0.id == id }?.videoSeconds
        return FinishedState(hasFilmed: finished.hasFilmed, seconds: length.flatMap { $0 > 0 ? $0 : nil }, note: finished.note,
                             isWatchRecording: app.link.isRecording, trial: finished.trial, analysis: app.analysis.states[id])
    }

    private var corner: CourtGuide.Corner { app.settings.guideCorner.flatMap(CourtGuide.Corner.init) ?? .forehand(of: app.settings.racketHand) }
    private var openTrials: [Trial] { app.trials.filter { $0.nextIndex != nil } }

    /// The taps that need nothing but the model.
    func act(_ action: CaptureAction) {
        switch action {
        case .close, .markLines: break
        case .start: Task { await start() }
        case .stop: Task { await stop() }
        case .turnTo(let corner): app.settings.guideCorner = corner.rawValue
        case .use(let lens): Task { await changeLens(lens) }
        case .checkFraming: Task { await camera.checkFraming(lens: lens) }
        case .lockFocus(let isOn): Task { await camera.setLocked(isOn) }
        case .consent(let isGiven): consentGiven = isGiven
        case .drill(let name): drill = name
        case .trial(let id): blocks.choose(id, from: openTrials)
        case .dim(let isOn): picture.setDimmed(isOn)
        case .callWatch: Task { await watch.retry() }
        case .beginBlock: beginBlock()
        case .finishBlock: Task { await finishBlock() }
        }
    }
}
