#if targetEnvironment(simulator)
import SwiftUI
import TennisCore

/// Launched with `-scene <name>` on the simulator: one screen in one state, made up, with nothing running behind it.
/// `-large-text` draws it in a very large type size. Pictures of all of them come from the workflow.
enum RehearsalScene: String, CaseIterable {
    case first, ready, warning, details
    case clap, alone, recording, marked, dimmed
    case paused, pausedPlay, opening, refused, moved
    case lost, nosamples, battery
    case block, pressed, trial, lostblock
    case stop, stopAsk, stopRefused, status
    case over, overstuck, overAgain
    case sending, apart, asking, received, full, missing, stuck, session, deleted

    static let current = UserDefaults.standard.string(forKey: "scene").flatMap(RehearsalScene.init)
    static let hasLargeText = ProcessInfo.processInfo.arguments.contains("-large-text")

    fileprivate var hasLowBattery: Bool { [.warning, .details, .battery].contains(self) }

    fileprivate var block: BlockCue? {
        guard [.block, .pressed, .trial, .lostblock].contains(self) else { return nil }
        return BlockCue(id: "t-17", number: 17, total: 26, title: "Cách mới", way: "Đến sớm, bước nhỏ", strokes: 10, isRunning: self != .block && self != .pressed)
    }
}

/// The root of the app on the simulator: the real one, a scene, or the rehearsal of a whole session.
struct RehearsalView: View {
    @Environment(WatchModel.self) private var model

    var body: some View {
        if RehearsalScene.hasLargeText {
            screen.dynamicTypeSize(.accessibility3)
        } else {
            screen
        }
    }

    @ViewBuilder
    private var screen: some View {
        switch RehearsalScene.current {
        case nil: RootView().task { await model.rehearse() }
        case .details: NavigationStack { DetailsView() }
        case .marked: if let recording = model.recording { MarkedFace(summary: recording.summary) }
        case .stop, .stopRefused: RecordingView(page: .stop)
        case .stopAsk: if let recording = model.recording { StopPage(recording: recording, isConfirmingStop: true) }
        case .status:
            StatusView(cautions: model.recordingCautions, startedAt: model.recording?.startedAt, battery: model.device.battery, camera: "iPhone đang quay")
        case .dimmed: RootView().environment(\.isLuminanceReduced, true)
        case .session: NavigationStack { SessionView(id: model.outbox.items.first?.id ?? "") }
        default: RootView()
        }
    }
}

/// A session of 38 minutes with two rests in it.
private struct PosedPlay {
    let first = 1_000.0
    let seconds = 2_292.0
    let swings: [Double]

    init() {
        var swings: [Double] = []
        for minute in 0..<38 {
            let isRest = minute % 14 > 11
            let count = isRest ? 1 : 5 + minute * 7 % 5
            let start = first + Double(minute * 60)
            swings += (0..<count).map { start + Double($0 * 6) }
        }
        self.swings = swings
    }

    func time(minute: Double) -> Double { first + minute * 60 }

    var progress: RecordingProgress {
        var progress = RecordingProgress()
        progress.sampleCount = Int(seconds * TennisConfig.sampleRate)
        progress.rateHz = TennisConfig.sampleRate
        (progress.firstT, progress.lastT) = (first, first + seconds)
        progress.swings = swings
        return progress
    }
}

extension WatchModel {
    func show(_ scene: RehearsalScene) {
        pose(DeviceStatus(battery: scene.hasLowBattery ? 0.18 : 0.82, isCharging: false, freeBytes: 12_400_000_000),
             needsPermission: scene == .first)
        switch scene {
        case .first, .ready, .warning, .details: break
        case .clap, .alone, .recording, .marked, .dimmed, .paused, .pausedPlay, .opening, .refused, .moved, .lost, .nosamples, .battery, .block, .pressed, .trial, .lostblock,
             .stop, .stopAsk, .stopRefused, .status:
            record(scene)
        case .over: finish(.sending(sessions: 1, share: 0.62, secondsLeft: 170))
        case .overAgain: finish(.sending(sessions: 1, share: 0.62, secondsLeft: 170), isLast: true)
        case .overstuck: finish(.apart(share: 0.62))
        case .deleted:
            finish(.received(sessions: 3), isReceived: true)
            page = .sync
            Task { await poseDeleted() }
        case .sending: list(.sending(sessions: 2, share: 0.62, secondsLeft: 170))
        case .apart: list(.apart(share: 0.62))
        case .asking: list(.asking)
        case .received, .session: list(.received(sessions: 3), isReceived: true)
        case .full: list(.phoneFull)
        case .missing: list(.appMissing)
        case .stuck: list(.stuck)
        }
    }

    private func record(_ scene: RehearsalScene) {
        let play = PosedPlay()
        var recording = Recording(info: .begunOnWatch(), startedAt: Date(timeIntervalSinceNow: -play.seconds), progress: play.progress,
                                  marks: [play.time(minute: 9.5), play.time(minute: 24.5)])
        switch scene {
        case .clap:
            recording.startedAt = Date(timeIntervalSinceNow: -9)
            claps.pose(felt: 2)
        case .alone: recording = Recording(info: .begunOnWatch(), startedAt: Date())
        case .marked: recording.marks.append(play.time(minute: 38.1))
        case .nosamples: recording.progress.secondsWithoutSamples = 12
        case .status: (recording.progress.gapCount, recording.progress.gapSeconds) = (2, 3.4)
        default: break
        }
        let isLost = scene == .lost || scene == .lostblock
        let isPaused = [.paused, .pausedPlay, .opening, .refused].contains(scene)
        pose(recording, phone: PhoneState(session: recording.info, camera: scene == .alone ? .off : isPaused ? .paused : .filming, byPlayer: isPaused, moved: scene == .moved,
                                          block: scene.block, sentAt: Date().timeIntervalSince1970 - (isLost ? 60 : 0)),
             blockBegan: play.swings[play.swings.count - 7], isPressed: scene == .pressed)
        switch scene {
        case .pausedPlay: poseReminder()
        case .opening: ask.pose(waiting: .goOn, refusal: nil)
        case .refused: ask.pose(waiting: nil, refusal: .init(action: .goOn, reason: "Chưa quay tiếp được vì máy đang nóng."))
        case .stopRefused: ask.pose(waiting: nil, refusal: .init(action: .stop, reason: "Chưa nối được với iPhone."))
        default: break
        }
    }

    private func finish(_ status: TransferStatus, isReceived: Bool = false, isLast: Bool = false) {
        let play = PosedPlay()
        list(status, isReceived: isReceived)
        let marks = [9.5, 24.5, 35.5].map(play.time)
        pose(FinishedSession(id: outbox.items[0].id, summary: PlaySummary(progress: play.progress, marks: marks, measuresSwing: true)),
             isLast: isLast, info: outbox.items[0].session)
    }

    /// The newest session on its way, one waiting behind it, and one that has arrived. `isReceived`: all three have.
    private func list(_ status: TransferStatus, isReceived: Bool = false) {
        outbox.pose([session("2026-12-27T10:32:00Z", minutes: 48, share: isReceived ? 1 : 0.62), session("2026-12-26T02:10:00Z", minutes: 61, share: isReceived ? 1 : 0),
                     session("2026-12-24T00:30:00Z", minutes: 90, share: 1)], status)
        page = .sync
    }

    private func session(_ startedAt: String, minutes: Int, share: Double) -> TransferQueue.Item {
        let bytes = minutes * 384_000
        return TransferQueue.Item(session: SessionInfo(sessionID: startedAt, playerID: "", racketHand: .right, watchWrist: .right, startedAt: startedAt),
                                  state: share < 1 ? .sending : .acknowledged, sentBytes: share * Double(bytes), totalBytes: bytes,
                                  waitingFiles: share < 1 ? 20 : 0, largestWaiting: 384_000, sampleCount: minutes * 6000, duration: Double(minutes * 60), gapCount: 0)
    }
}
#endif
