#if targetEnvironment(simulator)
import SwiftUI
import TennisCore

/// Launched with `-scene <name>` on the simulator: one screen in one state, made up, with nothing running behind it.
/// `-large-text` draws it in a very large type size. Pictures of all of them come from the workflow.
enum RehearsalScene: String, CaseIterable {
    case first, ready, warning, details
    case recording, status, lost, nosamples, trial, dimmed
    case sending, received, stuck, session

    static let current = UserDefaults.standard.string(forKey: "scene").flatMap(RehearsalScene.init)
    static let hasLargeText = ProcessInfo.processInfo.arguments.contains("-large-text")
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
        case .status: RecordingView(page: .status)
        case .dimmed: RootView().environment(\.isLuminanceReduced, true)
        case .session: NavigationStack { SessionView(id: model.outbox.items.first?.id ?? "") }
        default: RootView()
        }
    }
}

extension WatchModel {
    func show(_ scene: RehearsalScene) {
        let wrist = DeviceStatus.wrist
        let racketHand: Hand = scene == .warning || scene == .details ? (wrist == .right ? .left : .right) : wrist
        pose(DeviceStatus(battery: 0.82, isCharging: false, freeBytes: 12_400_000_000), racketHand: racketHand,
             needsPermission: scene == .first)
        switch scene {
        case .first, .ready, .warning, .details: break
        case .recording, .status, .lost, .nosamples, .trial, .dimmed: record(scene)
        case .sending: list(.sending, sent: 17, isStuck: false)
        case .received: list(.acknowledged, sent: 49, isStuck: false)
        case .stuck, .session: list(.sending, sent: 17, isStuck: true)
        }
    }

    private func record(_ scene: RehearsalScene) {
        let info = SessionInfo(playerID: profile.playerID, racketHand: profile.racketHand, watchWrist: DeviceStatus.wrist)
        var progress = RecordingProgress()
        progress.sampleCount = 75_400
        progress.rateHz = TennisConfig.sampleRate
        if scene == .nosamples { progress.secondsWithoutSamples = 12 }
        let block = BlockCue(id: "t-3", number: 3, total: 16, title: "Cách mới", way: "dừng hẳn rồi mới đánh", strokes: 10, isRunning: true)
        let spokeAt = Date().timeIntervalSince1970 - (scene == .lost ? 60 : 0)
        poseRecording(info, startedAt: Date(timeIntervalSinceNow: -754), markCount: 2, progress: progress,
                      phone: PhoneState(session: info, block: scene == .trial ? block : nil, sentAt: spokeAt))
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
