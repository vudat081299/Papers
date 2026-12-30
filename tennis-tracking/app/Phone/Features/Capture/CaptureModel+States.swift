// Like the model, not part of the tests that run without Apple's frameworks.
import AVFoundation
import TennisCore
import UIKit

/// What the screens draw, as plain values.
extension CaptureModel {
    func setup(now: Date = Date()) -> SetupState {
        var state = SetupState(watch: app.link.line(now: now))
        state.isCameraReady = phase == .ready
        state.isLandscape = picture.isLandscape
        state.safety = monitor.verdict
        state.place = app.settings.cameraPlace
        state.corner = corner
        state.racketHand = app.settings.racketHand
        state.lens = lens
        state.hasLensChoice = CaptureEngine.hasUltraWide && app.settings.cameraPlace == .corner
        state.framing = camera.framing
        state.isCheckingFraming = camera.isCheckingFraming
        state.lines = camera.calibration.map(LinesFit.init)
        state.isFocusLocked = camera.isLocked
        state.oldLines = rememberedLines.map { Format.ago(Date(timeIntervalSince1970: $0.savedAt), now: now) }
        state.isTakingStill = camera.isTakingStill
        state.hasWatch = app.link.availability.hasWatch
        state.withoutWatch = filmsWithoutWatch
        state.saves = app.settings.capture.saves
        if watch.healthIsRefused { state.watchAdvice.append(WatchLauncher.refusedText) }
        if isOnWrongWrist { state.watchAdvice.append(HandText.otherWrist + " " + HandText.howToChange) }
        if canReopen(now: now) { state.reopens = lastFilm?.info.startedDate.map(Format.time) }
        state.senses = senseState(isFilming: false)
        state.hasConsent = consentGiven
        state.drill = drill
        state.recentDrills = SetupState.recentDrills((app.sessions ?? []).map(\.info.drill))
        state.trialID = blocks.current?.trial.id
        if !state.withoutWatch {
            state.trials = openTrials.map { SetupState.TrialChoice(id: $0.id, name: $0.name) }
            state.turn = blocks.turn
        }
        return state
    }

    func filming() -> FilmingState {
        let withoutWatch = filmsWithoutWatch
        var state = FilmingState(watch: withoutWatch ? nil : watch.verdict)
        state.stage = phase == .recording ? .filming : phase == .starting ? .starting : .finishing
        state.startedAt = recording?.startedAt
        state.pause = keeper.pause
        state.isOpening = keeper.isOpening
        state.move = moves.note
        state.hasLines = camera.calibration != nil
        state.darkensByItself = options.darkAfterS > 0
        state.canPause = canPause
        if let hold = recording?.hold, hold.pausedAt != nil { state.pausedAt = state.startedAt?.addingTimeInterval(hold.filmed(at: 0)) }
        state.hasClosedFilm = recording?.hasClosedFilm == true
        state.playsWhilePaused = keeper.pause == .player && reminder.hasReminded
        state.watchHasRecorded = watch.hasRecorded
        state.isWatchMissing = !withoutWatch && watch.isMissing
        state.isCallingWatch = watch.isCalling
        state.watchSince = withoutWatch ? nil : watch.recordsSince
        state.isOnWrongWrist = !withoutWatch && isOnWrongWrist
        state.keptSeconds = recording?.kept
        state.turn = blocks.turn
        if case .warn(let text) = monitor.verdict { state.warning = text }
        state.battery = monitor.conditions.battery
        state.minutesLeft = monitor.conditions.minutesLeft
        state.droppedFrames = recording?.dropped ?? 0
        state.senses = senseState(isFilming: true)
        return state
    }

    /// Without saving nothing is looked for, and an empty panel would only cover the picture.
    private func senseState(isFilming: Bool) -> SenseState? {
        options.saves && options.showsSenses ? SenseState(options: options, isFilming: isFilming, report: senses) : nil
    }

    func afterStop(_ finished: Finished, now: Date) -> FinishedState {
        let id = currentID(of: finished)
        let length = app.sessions?.first { $0.id == id }?.videoSeconds
        return FinishedState(hasFilmed: finished.hasFilmed, seconds: length.flatMap { $0 > 0 ? $0 : nil }, note: finished.note,
                             hasWatch: !filmsWithoutWatch, isWatchRecording: !filmsWithoutWatch && app.link.isRecording, canReopen: canReopen(now: now),
                             trial: finished.trial, analysis: app.analysis.states[id])
    }

    /// Every second. With VoiceOver nobody touches the screen to keep it on.
    func restScreen(now: Date) {
        guard isRecording, !picture.isDimmed, !UIAccessibility.isVoiceOverRunning, screen.isDue(at: now, after: options.darkAfterS, filming()) else { return }
        picture.setDimmed(true)
    }

    private var corner: CourtGuide.Corner { app.settings.guideCorner.flatMap(CourtGuide.Corner.init) ?? .forehand(of: app.settings.racketHand) }
    private var openTrials: [Trial] { app.trials.filter { $0.nextIndex != nil } }

    /// The taps that need nothing but the model.
    func act(_ action: CaptureAction) {
        screen.touch(at: Date())
        switch action {
        case .close, .markLines, .lookAtOldLines, .lookBack, .tune: break
        case .start: Task { await start() }
        case .reopen: Task { await reopen() }
        case .pause: Task { await pause() }
        case .goOn: Task { await goOn() }
        case .stop: Task { await stop() }
        case .stand(let place): Task { await stand(place) }
        case .turnTo(let corner): app.settings.guideCorner = corner.rawValue
        case .use(let lens): Task { await changeLens(lens) }
        case .keepLines: Task { await keepLines() }
        case .checkFraming: Task { await camera.checkFraming(lens: lens, place: app.settings.cameraPlace) }
        case .lockFocus(let isOn): Task { await camera.setLocked(isOn) }
        case .save(let isOn): app.settings.capture.saves = isOn
        case .skipWatch(let isOn): skipsWatch = isOn
        case .consent(let isGiven): consentGiven = isGiven
        case .drill(let name): drill = name
        case .trial(let id): blocks.choose(id, from: openTrials)
        case .dim(let isOn): picture.setDimmed(isOn)
        case .touched: break
        case .asking(let isOpen): screen.isAsking = isOpen
        case .callWatch: Task { await watch.retry() }
        case .beginBlock: beginBlock()
        case .finishBlock: Task { await finishBlock() }
        }
    }
}
