import SwiftUI
import TennisCore

/// Launched with `-rehearse-live` on the simulator, which has no Watch beside it: made-up samples go through the real model.
/// Always off on a real iPhone.
@MainActor
enum LiveRehearsal {
    #if targetEnvironment(simulator)
    static let isOn = ProcessInfo.processInfo.arguments.contains("-rehearse-live")
    static func model(_ app: AppModel) -> LiveModel? {
        isOn ? LiveModel(app: app, source: PretendWatch(), namer: LiveNamer { _ in LiveNamer.Loaded(model: PretendNames()) }) : nil
    }
    #else
    static let isOn = false
    static func model(_ app: AppModel) -> LiveModel? { nil }
    #endif
}

#if targetEnvironment(simulator)
/// A swing every three seconds, a heart that slowly beats faster, and four seconds without a connection in every half minute.
@MainActor
private final class PretendWatch: LiveSource {
    private(set) var availability = WatchLink.Availability.reachable
    private(set) var status: WatchStatus?
    private(set) var statusDate: Date?
    var onLive: ((LivePacket) -> Void)?
    private var play: Task<Void, Never>?
    private var outlet = LiveOutlet()

    func openWatchApp() async -> String? {
        try? await Task.sleep(for: .seconds(1.5))
        return nil
    }

    func push(_ state: PhoneState, stored: Bool) { outlet.every = state.live ?? outlet.every }

    func start(_ info: SessionInfo, byPlayer: Bool) async -> LinkReply {
        play = Task { [weak self] in
            var sent = 0
            while !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(200))
                self?.say(info.sessionID, .recording, samples: sent)
                let samples = (sent..<(sent + 20)).map(Self.sample)
                sent += 20
                guard sent % 3000 > 400 || sent < 3000 else { continue }
                self?.send(samples, of: info.sessionID, bpm: 118 + sent / 400)
            }
        }
        return LinkReply(ok: true)
    }

    private func send(_ samples: [MotionSample], of id: String, bpm: Int) {
        outlet.add(samples)
        guard let packet = outlet.next(), let newest = packet.last else { return }
        onLive?(LivePacket(sessionID: id, clockOffset: Date().timeIntervalSince1970 - newest.t, samples: packet, bpm: bpm))
    }

    func stop(_ sessionID: String) async -> LinkReply {
        play?.cancel()
        say("", .ready, samples: 0)
        return LinkReply(ok: true)
    }

    private func say(_ id: String, _ state: WatchState, samples: Int) {
        status = WatchStatus(sessionID: id, state: state, sampleCount: samples, rateHz: 100, battery: 0.8, queued: 0)
        statusDate = Date()
    }

    private static func sample(_ index: Int) -> MotionSample {
        let t = Double(index) / 100
        let swing = exp(-pow((t.truncatingRemainder(dividingBy: 3) - 1.5) / 0.12, 2)) * (20 + Double(index / 300 * 7 % 9))
        let sway = 1.2 + sin(t * 5)
        return MotionSample(t: t, seq: UInt32(index), acc: .zero, gyro: Vec3(x: 0, y: Float(sway), z: Float(swing)), gravity: Vec3(x: 0, y: 0, z: -1), quat: .zero)
    }
}

/// The real models would not take the swings above for strokes.
private struct PretendNames: StrokeClassifying {
    let version = "rehearsal"
    func probabilities(window: [Float]) throws -> [Double]? {
        var row = [Double](repeating: 0, count: TennisConfig.modelClasses.count)
        row[Int(abs((window.max() ?? 0) * 3)) % 2] = 1
        return row
    }
}
#endif
