import SwiftUI
import TennisCore
@testable import TennisTracking

/// The simulator has no camera, so a frame of the synthetic film stands in for the live picture.
extension Gallery {
    static let capture: [GalleryPage] = options + setup + recording + after + marking

    // MARK: Settings

    private static let options: [GalleryPage] = [
        GalleryPage("capture-options") { _ in try CaptureOptionsSheet(settings: settings { $0.saves = false }) },
        GalleryPage("capture-options-short") { _ in
            let own = try settings { $0.saves = true }
            return NavigationStack { CaptureOptionsView(settings: own) }
        },
        GalleryPage("capture-options-saving") { _ in try CaptureOptionsSheet(settings: settings { $0.saves = true }, level: -38) },
        GalleryPage("capture-options-saving-end") { _ in try CaptureOptionsSheet(settings: settings { $0.saves = true }, level: -38).defaultScrollAnchor(.bottom) },
        GalleryPage("capture-options-nothing-finds") { _ in
            try CaptureOptionsSheet(settings: settings { ($0.saves, $0.usesSound, $0.usesPicture) = (true, false, false) }).defaultScrollAnchor(.bottom)
        },
    ]

    private static func senses(people: Int, isPlaying: Bool, isFilming: Bool = false) -> SenseState {
        var options = CaptureOptions()
        options.saves = true
        var report = SenseReport(now: 100)
        report.people = (0..<people).map { CGRect(x: 0.3 + 0.25 * Double($0), y: 0.35, width: 0.06, height: 0.3) }
        report.lookedAt = 97
        report.level = isPlaying ? -28 : -62
        report.sound = CourtSound(.init(t: isPlaying ? 99 : 60, loudness: -28), confidence: isPlaying ? 0.87 : 0.12, options)
        if isPlaying { (report.ballPath, report.ballAt) = ([CGPoint(x: 0.4, y: 0.5), CGPoint(x: 0.5, y: 0.38), CGPoint(x: 0.62, y: 0.36)], 99) }
        (report.swingAt, report.swingsUntil) = (isPlaying ? 98 : 60, 98)
        report.playingBy = isPlaying ? [.sound, .watch] : []
        report.framesPerSecond = 60
        if isFilming { report.backlog = FilmBacklog(seconds: 95, bytes: 140_000_000) }
        return SenseState(options: options, isFilming: isFilming, report: report)
    }

    /// Of their own: the other pages must not find them changed.
    private static func settings(_ change: (inout CaptureOptions) -> Void) throws -> AppSettings {
        let settings = AppSettings(store: try found(UserDefaults(suiteName: "gallery-\(UUID().uuidString)")))
        change(&settings.capture)
        return settings
    }

    // MARK: Before Start

    private static let setup: [GalleryPage] = [
        GalleryPage("capture-setup-wide", isWide: true) { try await camera($0, .setup(fresh)) },
        GalleryPage("capture-setup-tall") { data in
            var state = fresh
            state.isLandscape = false
            return try await camera(data, .setup(state))
        },
        GalleryPage("capture-setup-ready", isWide: true) { try await camera($0, .setup(prepared), marked: true) },
        GalleryPage("capture-setup-senses", isWide: true) { data in
            var state = prepared
            state.saves = true
            state.senses = senses(people: 1, isPlaying: true)
            return try await camera(data, .setup(state))
        },
        GalleryPage("capture-setup-senses-tall") { data in
            var state = prepared
            state.senses = senses(people: 0, isPlaying: false)
            return try await camera(data, .setup(state))
        },
        GalleryPage("capture-setup-hot", isWide: true) { data in
            var state = prepared
            state.safety = .pause(.heat)
            state.framing = FramingCheck(heights: [0.09], feetCut: false, lens: .ultraWide)
            state.lines = LinesFit(points: 9, error: 0.42)
            return try await camera(data, .setup(state))
        },
        GalleryPage("capture-setup-full", isWide: true) { data in
            var state = prepared
            state.safety = CaptureSafety.evaluate(CaptureConditions(freeBytes: 0))
            return try await camera(data, .setup(state))
        },
        GalleryPage("capture-setup-reopen", isWide: true) { try await camera($0, .setup(stopped)) },
        GalleryPage("capture-setup-reopen-tall") { try await camera($0, .setup(stopped)) },
        // The phone lies on its side while the screen is locked upright.
        GalleryPage("capture-setup-locked") { try await camera($0, .setup(prepared), marked: true) },
        GalleryPage("capture-setup-without-watch", isWide: true) { try await camera($0, .setup(alone), marked: true) },
        GalleryPage("capture-setup-without-watch-tall") { try await camera($0, .setup(alone), marked: true) },
        GalleryPage("capture-step-without-watch", isWide: true) { try await camera($0, .setup(alone), step: .watch) },
        GalleryPage("capture-step-place-net", isWide: true) { data in
            var state = fresh
            state.stand = .init(.net, .right, .wide)
            return try await camera(data, .setup(state), step: .place)
        },
        GalleryPage("capture-step-place-far", isWide: true) { data in
            var state = fresh
            state.stand.spot = Point2(x: Court.length + 5, y: 4)
            return try await camera(data, .setup(state), step: .place)
        },
        GalleryPage("capture-step-lines-low", isWide: true) { data in
            var state = prepared
            state.stand = .init(.net, .right, .wide)
            state.lines = LinesFit(points: 8, error: 0.1, place: .net, standing: StandingAccuracy(depth: 0.7))
            return try await camera(data, .setup(state), step: .lines)
        },
        GalleryPage("capture-step-lines-missing", isWide: true) { data in
            var state = prepared
            state.stand.lens = .wide
            state.lines = LinesFit(points: 8, error: 0.08, missing: try cutOff())
            return try await camera(data, .setup(state), step: .lines)
        },
        GalleryPage("capture-setup-old-lines", isWide: true) { try await camera($0, .setup(offered)) },
        GalleryPage("capture-step-lines-old", isWide: true) { try await camera($0, .setup(offered), step: .lines) },
        GalleryPage("capture-step-lines-old-tall") { try await camera($0, .setup(offered), step: .lines) },
        step("place", .place), step("lines", .lines), step("watch", .watch), step("drill", .drill),
        GalleryPage("capture-step-place-tall") { try await camera($0, .setup(troubled), step: .place) },
        GalleryPage("capture-step-watch-tall") { try await camera($0, .setup(troubled), step: .watch) },
        GalleryPage("capture-step-drill-tall") { try await camera($0, .setup(prepared), step: .drill) },
    ]

    private static func step(_ name: String, _ step: SetupStep) -> GalleryPage {
        GalleryPage("capture-step-\(name)", isWide: true) { try await camera($0, .setup(fresh), step: step) }
    }

    private static let fresh = SetupState(watch: WatchLine("Đã kết nối với Watch", .good), recentDrills: ["Thuận tay chéo sân", "Giao bóng"])

    private static var prepared: SetupState {
        var state = fresh
        state.framing = FramingCheck(heights: [0.18], feetCut: false, lens: .ultraWide)
        state.lines = LinesFit(points: 11, error: 0.04)
        state.isFocusLocked = true
        state.drill = "Thuận tay chéo sân"
        state.trials = [SetupState.TrialChoice(id: "a", name: "Đánh sâu")]
        state.trialID = "a"
        state.turn = turn(isRunning: false)
        return state
    }

    /// The lines of an earlier day may still fit.
    private static var offered: SetupState {
        var state = fresh
        state.oldLines = "2 ngày trước"
        return state
    }

    /// A few minutes after a Stop.
    private static var stopped: SetupState {
        var state = fresh
        state.reopens = "14:05"
        return state
    }

    /// Nobody here has a Watch, and only the plays are to be stored.
    private static var alone: SetupState {
        var state = prepared
        state.watch = WatchLine(availability: .notPaired, status: nil)
        state.hasWatch = false
        state.withoutWatch = true
        state.saves = true
        state.trials = []
        state.turn = nil
        return state
    }

    private static var watchTroubles: WatchTroubles {
        var status = WatchStatus(sessionID: "s", state: .recording, sampleCount: 9, rateHz: 100, battery: 0.18, queued: 0)
        (status.troubles, status.gaps) = ([.batteryLow, .gaps], WatchGaps(count: 2, seconds: 3.4))
        return WatchTroubles(status)
    }

    private static var troubled: SetupState {
        var state = fresh
        state.stand = .init(spot: Point2(x: 4, y: -2), lens: .wide)
        state.framing = FramingCheck(heights: [0.12], feetCut: false, lens: .wide)
        state.watch = WatchLine(availability: .unreachable, status: nil)
        state.watchAdvice = [WatchLauncher.refusedText] + watchTroubles.advice
        return state
    }

    // MARK: Filming

    private static let recording: [GalleryPage] = [
        GalleryPage("capture-recording-wide", isWide: true) { try await camera($0, .filming(filming()), marked: true) },
        GalleryPage("capture-recording-tall") { try await camera($0, .filming(filming()), marked: true) },
        GalleryPage("capture-recording-empty", isWide: true) { try await camera($0, .filming(slowed(.emptyCourt))) },
        GalleryPage("capture-recording-empty-tall") { try await camera($0, .filming(slowed(.emptyCourt))) },
        GalleryPage("capture-recording-slow", isWide: true) { try await camera($0, .filming(slowed(.slowPhone, to: 41)), marked: true) },
        GalleryPage("capture-recording-plays", isWide: true) { try await camera($0, .filming(playsOnly), marked: true) },
        GalleryPage("capture-recording-plays-tall") { try await camera($0, .filming(playsOnly), marked: true) },
        GalleryPage("capture-recording-claps", isWide: true) { data in
            var state = filming(seconds: 20)
            state.watchSince = Date()
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-recording-calling", isWide: true) { try await camera($0, .filming(silent(isMissing: false))) },
        GalleryPage("capture-no-watch-wide", isWide: true) { try await camera($0, .filming(silent(isMissing: true))) },
        GalleryPage("capture-no-watch-tall") { try await camera($0, .filming(silent(isMissing: true))) },
        GalleryPage("capture-no-watch-trial", isWide: true) { data in
            var state = silent(isMissing: true)
            state.turn = turn(isRunning: true)
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-watch-lost", isWide: true) { try await camera($0, .filming(lost)) },
        GalleryPage("capture-watch-lost-tall") { try await camera($0, .filming(lost)) },
        GalleryPage("capture-recording-warned", isWide: true) { data in
            var state = filming()
            state.warning = "Pin còn 12%"
            state.battery = 0.12
            state.watchTroubles = watchTroubles
            state.watch = .separate("b")
            return try await camera(data, .filming(state), marked: true)
        },
        // Nothing but a small sign, until the player asks.
        GalleryPage("capture-watch-hint", isWide: true) { data in
            var state = filming()
            var status = WatchStatus(sessionID: "s", state: .recording, sampleCount: 9, rateHz: 100, battery: 0.8, queued: 0)
            (status.troubles, status.gaps) = ([.gaps], WatchGaps(count: 2, seconds: 3.4))
            state.watchTroubles = WatchTroubles(status)
            return try await camera(data, .filming(state), marked: true)
        },
        GalleryPage("capture-finishing", isWide: true) { data in
            var state = filming()
            state.stage = .finishing
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-trial-claps", isWide: true) { data in
            var state = trial(turn(isRunning: false))
            state.watchSince = Date()
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-hot", isWide: true) { data in
            var state = filming()
            state.pause = .heat
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-trial", isWide: true) { try await camera($0, .filming(trial(turn(isRunning: false)))) },
        GalleryPage("capture-trial-tall") { try await camera($0, .filming(trial(turn(isRunning: true)))) },
        GalleryPage("capture-moved", isWide: true) { try await camera($0, .filming(moved), marked: true) },
        GalleryPage("capture-moved-tall") { try await camera($0, .filming(moved), marked: true) },
        // Everything at once: what the player has to do must still be seen.
        GalleryPage("capture-moved-hot-senses", isWide: true) { try await camera($0, .filming(crowded), marked: true) },
        GalleryPage("capture-moved-hot-senses-tall") { try await camera($0, .filming(crowded), marked: true) },
        GalleryPage("capture-moved-no-lines", isWide: true) { data in
            var state = moved
            state.hasLines = false
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-moved-unsure", isWide: true) { data in
            var state = moved
            state.move = .unsure
            return try await camera(data, .filming(state), marked: true)
        },
        GalleryPage("capture-moved-dimmed", isWide: true) { try await camera($0, .filming(moved), isDimmed: true) },
        GalleryPage("capture-paused", isWide: true) { try await camera($0, .filming(paused)) },
        GalleryPage("capture-paused-tall") { try await camera($0, .filming(paused)) },
        GalleryPage("capture-paused-reminder", isWide: true) { try await camera($0, .filming(forgotten)) },
        GalleryPage("capture-paused-reminder-tall") { try await camera($0, .filming(forgotten)) },
        GalleryPage("capture-paused-dimmed", isWide: true) { try await camera($0, .filming(paused), isDimmed: true) },
        GalleryPage("capture-opening", isWide: true) { data in
            var state = filming()
            (state.isOpening, state.canPause) = (true, false)
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-paused-film", seconds: 4) { ClosedFilmView(films: try closedFilms($0)) },
        GalleryPage("capture-paused-film-wide", isWide: true, seconds: 4) { ClosedFilmView(films: try closedFilms($0)) },
        GalleryPage("capture-stop-question") { try await camera($0, .filming(filming()), marked: true, asksToStop: true) },
        GalleryPage("capture-dimmed", isWide: true) { try await camera($0, .filming(filming()), isDimmed: true) },
        GalleryPage("capture-senses-play", isWide: true) { data in
            var state = filming()
            state.senses = senses(people: 2, isPlaying: true, isFilming: true)
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-senses-rest", isWide: true) { data in
            var state = filming()
            state.senses = senses(people: 0, isPlaying: false, isFilming: true)
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-senses-off", isWide: true) { data in
            var state = filming()
            var options = CaptureOptions()
            (options.saves, options.slowsEmptyCourt, options.findsPlays) = (true, false, false)
            state.senses = SenseState(options: options, isFilming: true)
            return try await camera(data, .filming(state))
        },
        GalleryPage("capture-dimmed-senses", isWide: true) { data in
            var state = filming()
            state.senses = senses(people: 2, isPlaying: true, isFilming: true)
            return try await camera(data, .filming(state), isDimmed: true)
        },
        GalleryPage("capture-dimmed-warned", isWide: true) { data in
            var state = filming()
            state.warning = "Pin còn 12%"
            return try await camera(data, .filming(state), isDimmed: true)
        },
        GalleryPage("capture-dimmed-alarm", isWide: true) { try await camera($0, .filming(silent(isMissing: true)), isDimmed: true) },
    ]

    private static func filming(seconds: Double = 754) -> FilmingState {
        var state = FilmingState(startedAt: Date().addingTimeInterval(-seconds), watch: .recording)
        state.battery = 0.74
        state.minutesLeft = 190
        state.canPause = true
        state.rate = FilmRate(saved: 60, wanted: 60)
        return state
    }

    private static func slowed(_ reason: FilmRate.Reason, to saved: Int = 2) -> FilmingState {
        var state = filming()
        state.rate = FilmRate(saved: saved, wanted: 60, reason: reason)
        return state
    }

    private static var moved: FilmingState {
        var state = filming()
        state.move = .moved
        state.hasLines = true
        return state
    }

    private static var crowded: FilmingState {
        var state = moved
        state.warning = "iPhone đang nóng"
        state.senses = senses(people: 2, isPlaying: true, isFilming: true)
        state.keptSeconds = 420
        return state
    }

    private static var paused: FilmingState {
        var state = filming()
        state.pause = .player
        state.pausedAt = Date()
        state.canPause = false
        state.hasClosedFilm = true
        return state
    }

    /// The camera and the Watch are both off, and the player plays on.
    private static var forgotten: FilmingState {
        var state = paused
        state.playsWhilePaused = true
        state.warning = "Pin còn 12%"
        state.battery = 0.12
        return state
    }

    /// The film of the finished session stands in for the one before a pause.
    private static func closedFilms(_ data: GalleryData) throws -> [ClosedFilm] {
        let folder = data.app.repository.folder(data.filmed.id)
        let start = try found(VideoParts.times(1, in: folder).first)
        return ClosedFilm.all(in: folder, swings: [4, 9, 15].map { start + $0 })
    }

    /// Without a Watch, and without the rests.
    private static var playsOnly: FilmingState {
        var state = filming(seconds: 1_860)
        state.watch = nil
        state.keptSeconds = 725
        return state
    }

    private static var lost: FilmingState {
        var state = filming()
        state.watch = .lost
        return state
    }

    private static func silent(isMissing: Bool) -> FilmingState {
        var state = filming(seconds: isMissing ? 40 : 4)
        state.watch = .notRecording(isMissing ? "Chưa liên lạc được với Watch. Hãy mở app Tennis Tracking trên Watch." : "Đang gọi Watch…")
        state.watchHasRecorded = false
        state.isWatchMissing = isMissing
        state.isCallingWatch = !isMissing
        return state
    }

    private static func trial(_ turn: TrialTurn) -> FilmingState {
        var state = filming()
        state.turn = turn
        return state
    }

    private static func turn(isRunning: Bool) -> TrialTurn {
        TrialTurn(cue: BlockCue(id: "a-3", number: 3, total: 16, title: "Cách mới", way: "Đánh cao qua lưới, nhắm sâu giữa sân", strokes: 10, isRunning: isRunning),
                  next: "Cách cũ")
    }

    // MARK: After Stop, or without a camera

    private static let after: [GalleryPage] = [
        GalleryPage("capture-finished") { _ in finished(FinishedState(seconds: 2880, analysis: .waitingForWatch(received: 3, total: 12))) },
        GalleryPage("capture-finished-wide", isWide: true) { _ in finished(FinishedState(seconds: 2880, analysis: .running(.detect, 0.4))) },
        GalleryPage("capture-finished-watch-on") { _ in
            finished(FinishedState(seconds: 1260, note: "Camera gặp lỗi nên đã dừng quay. Phần đã quay vẫn còn.", isWatchRecording: true, canReopen: true,
                                   analysis: .waitingForWatch(received: 0, total: nil)))
        },
        GalleryPage("capture-finished-reopen") { _ in finished(FinishedState(seconds: 2880, canReopen: true, analysis: .waitingForWatch(received: 3, total: 12))) },
        GalleryPage("capture-finished-reopen-wide", isWide: true) { _ in
            finished(FinishedState(seconds: 2880, canReopen: true, analysis: .waitingForWatch(received: 3, total: 12)))
        },
        GalleryPage("capture-finished-without-watch") { _ in finished(FinishedState(seconds: 2880, hasWatch: false, analysis: .running(.plays, 0.4))) },
        GalleryPage("capture-finished-trial") { _ in
            finished(FinishedState(seconds: 2880, trial: PlayedTrial(id: "a", name: "Đánh sâu", played: 4, left: 9), analysis: .waitingForWatch(received: 3, total: 12)))
        },
        GalleryPage("capture-no-film") { _ in
            finished(FinishedState(hasFilmed: false, note: "Lần quay này không có hình nào. Số đo của Watch vẫn còn nếu Watch đã ghi."))
        },
        GalleryPage("capture-denied") { _ in problem(.noCameraAccess) },
        GalleryPage("capture-denied-wide", isWide: true) { _ in problem(.noMicrophoneAccess) },
        GalleryPage("capture-failed") { _ in problem(.failed("Không mở được camera sau của máy.")) },
    ]

    private static func finished(_ state: FinishedState) -> FinishedView { FinishedView(state: state, onOpen: {}, onStopWatch: {}, onNext: {}, onReopen: {}) }
    private static func problem(_ problem: CameraProblemView.Problem) -> CameraProblemView { CameraProblemView(problem: problem, onRetry: {}, onClose: {}) }

    // MARK: Marking the lines

    private static let marking: [GalleryPage] = [
        GalleryPage("capture-lines-guide", isWide: true) { try await lines($0, .guide) },
        GalleryPage("capture-lines-guide-tall") { try await lines($0, .guide) },
        GalleryPage("capture-lines-corners", isWide: true) { try await lines($0, .dragged) },
        GalleryPage("capture-lines-outside", isWide: true) { try await lines($0, .outside) },
        GalleryPage("capture-lines-outside-tall") { try await lines($0, .outside) },
        GalleryPage("capture-lines-crossed", isWide: true) { try await lines($0, .crossed) },
        GalleryPage("capture-lines-whole", isWide: true) { try await lines($0, .whole) },
        GalleryPage("capture-lines-whole-tall") { try await lines($0, .whole) },
        GalleryPage("capture-old-lines", isWide: true) { try await oldLines($0, .still) },
        GalleryPage("capture-old-lines-tall") { try await oldLines($0, .still) },
        GalleryPage("capture-old-lines-unsure", isWide: true) { try await oldLines($0, .unsure) },
        GalleryPage("capture-old-lines-moved", isWide: true) { try await oldLines($0, .moved) },
        GalleryPage("capture-old-lines-fit", isWide: true) { try await oldLines($0, .unsure, check: .fits) },
        GalleryPage("capture-old-lines-off", isWide: true) { try await oldLines($0, .unsure, check: .moved) },
        GalleryPage("capture-old-lines-off-tall") { try await oldLines($0, .unsure, check: .moved) },
        GalleryPage("capture-lines-video-moved", seconds: 4) { data in
            let app = try data.copy(data.filmed)
            let start = try found(try await app.repository.bundle(data.filmed.id).videoStart)
            try await app.repository.forgetLines(from: start + 3, settled: start + 4, because: CalibrationRecord.moved, session: data.filmed.id)
            let model = ReviewModel(app: app, sessionID: data.filmed.id)
            await model.load()
            return CalibrateVideoView(model: model, url: try found(model.videoURL))
        },
        GalleryPage("capture-lines-video", seconds: 4) { data in
            let model = await data.review(data.filmed)
            return CalibrateVideoView(model: model, url: try found(model.videoURL))
        },
    ]

    private static func oldLines(_ data: GalleryData, _ verdict: CameraShift.Verdict, check: CourtLineFinder.Check = .unsure) async throws -> OldLinesView {
        let (still, record) = try await film(data)
        return OldLinesView(image: still.image, old: OldLines(record: record, age: "2 ngày trước", verdict: verdict, check: check),
                            onKeep: {}, onCorrect: {}, onCancel: {})
    }

    /// How far the player has come.
    private enum Marked { case guide, dragged, outside, crossed, whole }

    private static func lines(_ data: GalleryData, _ marked: Marked) async throws -> CalibrationView {
        let (still, record) = try await film(data)
        let model = CalibrationModel(width: Double(still.image.width), height: Double(still.image.height), from: marked == .guide ? nil : record)
        let near = try found(model.point("near_base_left_doubles")), other = try found(model.point("near_base_right_doubles"))
        switch marked {
        case .guide: break
        case .dragged: model.nudge(dx: 1, dy: 0)
        case .whole:
            model.nudge(dx: 1, dy: 0)
            model.toggleFarHalf()
        case .outside: model.move(near.name, x: -0.25 * model.width, y: 1.2 * model.height)
        case .crossed: model.move(near.name, x: other.px + 0.1 * model.width, y: other.py)
        }
        return CalibrationView(image: still.image, validFrom: 0, model: model) { _ in }
    }

    /// A phone turned too far to the right to see the left corner.
    private static func cutOff() throws -> MissingGround {
        let phone = PlacedCamera(eye: Point2(x: -7, y: 5.5), aim: Point2(x: 6, y: 9), lens: .wide)
        let seen = Court.points.compactMap { point in phone.image(of: point.position).map { (court: point.position, image: Point2(x: $0.x * 1920, y: $0.y * 1080)) } }
        let map = try found(Homography.fit(image: seen.map(\.image), court: seen.map(\.court)))
        return try found(MissingGround(CalibrationRecord(validFrom: 0, imageWidth: 1920, imageHeight: 1080, points: [], homography: map.m, rmsM: 0)))
    }

    // MARK: The picture

    private static func camera(_ data: GalleryData, _ stage: CameraScreen<Image>.Stage, marked: Bool = false, isDimmed: Bool = false,
                               step: SetupStep? = nil, asksToStop: Bool = false) async throws -> CameraScreen<Image> {
        let (still, record) = try await film(data)
        return CameraScreen(stage: stage, now: Date(), calibration: marked ? record : nil, isDimmed: isDimmed, step: step, asksToStop: asksToStop, act: { _ in }) {
            Image(decorative: still.image, scale: 1).resizable()
        }
    }

    private static func film(_ data: GalleryData) async throws -> (still: VideoStill, record: CalibrationRecord) {
        let model = await data.review(data.filmed)
        let still = try await VideoStill.load(try found(model.videoURL), at: model.videoStart + 2, frames: model.bundle?.frames ?? [])
        return (still, try found(model.bundle?.calibrations.first))
    }

    private struct Missing: Error {}

    private static func found<Value>(_ value: Value?) throws -> Value {
        guard let value else { throw Missing() }
        return value
    }
}
