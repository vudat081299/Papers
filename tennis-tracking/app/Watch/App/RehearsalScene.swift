#if targetEnvironment(simulator)
import SwiftUI
import TennisCore

/// Launched with `-scene <name>` on the simulator: one screen in one state, made up, with nothing running behind it.
/// `-large-text` draws it in a very large type size. Pictures of all of them come from the workflow.
enum RehearsalScene: String, CaseIterable {
    case first, ready, warning, details
    case clap, alone, recording, marked, otherwrist, dimmed
    case paused, pausedPlay, opening, refused, moved
    case lost, nosamples, battery
    case block, pressed, trial, lostblock
    case stop, stopAsk, stopRefused, status
    case over, overstuck, overwrist, overAgain
    case sending, received, stuck, session

    static let current = UserDefaults.standard.string(forKey: "scene").flatMap(RehearsalScene.init)
    static let hasLargeText = ProcessInfo.processInfo.arguments.contains("-large-text")

    fileprivate var isOnOtherWrist: Bool { [.warning, .details, .otherwrist, .overwrist].contains(self) }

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
        let wrist = DeviceStatus.wrist
        pose(DeviceStatus(battery: scene == .battery ? 0.18 : 0.82, isCharging: false, freeBytes: 12_400_000_000),
             racketHand: scene.isOnOtherWrist ? wrist.other : wrist, needsPermission: scene == .first)
        switch scene {
        case .first, .ready, .warning, .details: break
        case .clap, .alone, .recording, .marked, .otherwrist, .dimmed, .paused, .pausedPlay, .opening, .refused, .moved, .lost, .nosamples, .battery, .block, .pressed, .trial, .lostblock,
             .stop, .stopAsk, .stopRefused, .status:
            record(scene)
        case .over, .overwrist: finish(isStuck: false)
        case .overAgain: finish(isStuck: false, isLast: true)
        case .overstuck: finish(isStuck: true)
        case .sending: list(.sending, sent: 17, isStuck: false)
        case .received: list(.acknowledged, sent: 49, isStuck: false)
        case .stuck, .session: list(.sending, sent: 17, isStuck: true)
        }
    }

    private var posedInfo: SessionInfo {
        SessionInfo(playerID: profile.playerID, racketHand: profile.racketHand, watchWrist: DeviceStatus.wrist)
    }

    private func record(_ scene: RehearsalScene) {
        let play = PosedPlay()
        var recording = Recording(info: posedInfo, startedAt: Date(timeIntervalSinceNow: -play.seconds), progress: play.progress,
                                  marks: [play.time(minute: 9.5), play.time(minute: 24.5)])
        switch scene {
        case .clap:
            recording.startedAt = Date(timeIntervalSinceNow: -9)
            claps.pose(felt: 2)
        case .alone: recording = Recording(info: posedInfo, startedAt: Date())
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

    private func finish(isStuck: Bool, isLast: Bool = false) {
        let play = PosedPlay()
        list(.sending, sent: 17, isStuck: isStuck)
        let marks = [9.5, 24.5, 35.5].map(play.time)
        pose(FinishedSession(id: outbox.items[0].id, summary: PlaySummary(progress: play.progress, marks: marks, measuresSwing: posedInfo.measuresSwing)),
             isLast: isLast, info: outbox.items[0].session)
    }

    /// The newest session in the given state above one that has arrived.
    private func list(_ state: TransferQueue.State, sent: Int, isStuck: Bool) {
        outbox.pose([session("2026-12-27T10:32:00Z", state, sent: sent, of: 49), session("2026-12-26T02:10:00Z", .acknowledged, sent: 62, of: 62)],
                    isStuck: isStuck)
        page = .sync
    }

    private func session(_ startedAt: String, _ state: TransferQueue.State, sent: Int, of total: Int) -> TransferQueue.Item {
        let minutes = total - 1
        return TransferQueue.Item(session: SessionInfo(sessionID: startedAt, playerID: profile.playerID, racketHand: .right, watchWrist: .right, startedAt: startedAt),
                                  state: state, sentFiles: sent, totalFiles: total, sampleCount: minutes * 6000, duration: Double(minutes * 60), gapCount: 0)
    }
}
#endif
