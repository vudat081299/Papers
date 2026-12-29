import SwiftUI
import TennisCore
@testable import TennisTracking

/// Every state of the live screen, upright and on its side. The wrist is drawn, not measured.
extension Gallery {
    static let live: [GalleryPage] = [
        page("live-ready", LiveState(stage: .ready(problem: nil))),
        page("live-problem", LiveState(stage: .ready(problem: "Watch không trả lời. Hãy mở app trên Watch rồi thử lại."))),
        page("live-opening", LiveState(stage: .opening)),
        page("live-waiting", playing(.waiting, nil)),
        page("live-no-stroke", playing(.good, nil, bpm: 96)),
        page("live-stroke", playing(.good, hit)),
        page("live-stroke-wide", playing(.good, hit), isWide: true),
        page("live-no-name-yet", playing(.good, stroke(9, nil, 1_540, isSettled: false), web: .online)),
        page("live-swing", playing(.good, stroke(9, StrokeKind.none, 1_210), web: .online)),
        page("live-web", playing(.good, hit, web: .online)),
        page("live-web-wide", playing(.good, hit, web: .online), isWide: true),
        page("live-web-failing", playing(.good, hit, web: .failing)),
        page("live-web-signed-out", LiveState(stage: .ready(problem: nil), web: .signedOut)),
        page("live-web-signed-out-wide", playing(.good, hit, web: .signedOut), isWide: true),
        page("live-web-ready", LiveState(stage: .ready(problem: nil), web: .ready)),
        page("live-late", playing(.good, stroke(9, .forehandVolley, 1_120), joinedLate: true)),
        page("live-unknown", playing(.recovered(3), stroke(9, .unknown, 960))),
        page("live-other-wrist", playing(.good, stroke(9, .backhand, nil), measuresSwing: false)),
        page("live-other-wrist-wide", playing(.good, stroke(9, .backhand, nil), measuresSwing: false), isWide: true),
        page("live-lost", playing(.lost(3), hit)),
        page("live-lost-wide", playing(.lost(3), hit), isWide: true),
        page("live-stopping", LiveState(stage: .stopping, isReachable: false, strokes: 24)),
        page("live-receiving", LiveState(stage: .receiving(received: 3, total: 5), strokes: 24)),
        page("live-done", LiveState(stage: .finished, strokes: 24)),
        page("live-done-wide", LiveState(stage: .finished, strokes: 24), isWide: true),
        GalleryPage("live-row") { data in
            FirstDayPage(menu: HomeMenu(canExport: false, onSettings: {}, onExport: {}), live: LiveDoor(isRecording: true) {}) {}.mainBar(filmsItself: true)
        },
    ]

    private static let hit = stroke(9, .forehand, 1_540)

    private static func stroke(_ t: Double, _ kind: StrokeKind?, _ dps: Double?, isSettled: Bool = true) -> LiveHit {
        LiveHit(id: t, t: t, kind: kind, confidence: nil, peakDPS: dps, isSettled: isSettled)
    }

    private static func playing(_ signal: LiveSignal, _ hit: LiveHit?, bpm: Int = 142, joinedLate: Bool = false, measuresSwing: Bool = true, web: LiveWeb? = nil) -> LiveState {
        LiveState(stage: .playing, signal: signal, latest: hit, strokes: hit == nil ? 0 : 24, joinedLate: joinedLate, bpm: signal == .waiting ? nil : bpm,
                  seconds: 274, measuresSwing: measuresSwing, web: web)
    }

    private static func page(_ name: String, _ state: LiveState, isWide: Bool = false) -> GalleryPage {
        GalleryPage(name, isWide: isWide, seconds: 0.5) { _ in
            LiveScreen(state: state, act: { _ in }) {
                LiveCurvePicture(samples: state.signal == .waiting ? [] : wrist(until: isLost(state) ? 7 : 10), hits: hits(state), right: state.signal == .waiting ? nil : 10, top: 1_540)
            }
        }
    }

    private static func isLost(_ state: LiveState) -> Bool { if case .lost = state.signal { return true } else { return false } }

    private static func hits(_ state: LiveState) -> [LiveHit] {
        guard let last = state.latest else { return [] }
        return [stroke(5.8, .backhand, last.peakDPS.map { _ in 1_180 }), last]
    }

    private static func wrist(until end: Double) -> [MotionSample] {
        (0..<Int(end * 100)).map { index in
            let t = Double(index) / 100
            let swings: Double = 26.5 * exp(-pow((t - 9) / 0.1, 2)) + 20 * exp(-pow((t - 5.8) / 0.1, 2))
            return MotionSample(t: t, seq: UInt32(index), acc: .zero, gyro: Vec3(x: 0, y: Float(1.2 + sin(t * 5)), z: Float(swings)), gravity: .zero, quat: .zero)
        }
    }
}
