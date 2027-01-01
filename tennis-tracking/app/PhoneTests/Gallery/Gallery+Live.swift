import SwiftUI
import TennisCore
@testable import TennisTracking

/// Every state of the live screen, upright and on its side. The wrist is drawn, not measured.
extension Gallery {
    static let live: [GalleryPage] = [
        page("live-ready", LiveState(stage: .ready(problem: nil))),
        page("live-ready-wide", LiveState(stage: .ready(problem: nil)), isWide: true),
        page("live-ready-small", LiveState(stage: .ready(problem: nil), web: .signedOut), isSmall: true),
        page("live-problem", LiveState(stage: .ready(problem: "Watch không trả lời. Hãy mở app trên Watch rồi thử lại."))),
        page("live-opening", LiveState(stage: .opening)),
        page("live-waiting", playing(.waiting, nil)),
        page("live-no-stroke", playing(.good, nil, bpm: 96)),
        page("live-stroke", playing(.good, hit)),
        page("live-stroke-wide", playing(.good, hit), isWide: true),
        page("live-stroke-small", playing(.good, hit, web: .signedOut), isSmall: true),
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
        page("live-lost", playing(.lost(3), stroke(5.8, .backhand, 1_180))),
        page("live-lost-wide", playing(.lost(3), stroke(5.8, .backhand, 1_180)), isWide: true),
        page("live-watch-stopped", playing(.stopped, stroke(5.8, .backhand, 1_180))),
        page("live-watch-stopped-early", playing(.stopped, nil)),
        page("live-packet-late", playing(.late, stroke(5.8, .backhand, 1_180))),
        page("live-delay-guessed", playing(.good, hit, isMeasured: false), isSmall: true),
        page("live-never-heard", playing(.lost(12), nil)),
        page("live-stopping", over(.stopping)),
        page("live-stopping-lost", over(.stopping, isReachable: false)),
        page("live-receiving", over(.receiving(received: 3, total: 5))),
        page("live-done", over(.finished)),
        page("live-done-wide", over(.finished), isWide: true),
        GalleryPage("live-row") { data in
            FirstDayPage(menu: HomeMenu(canExport: false, onSettings: {}, onAccount: {}, onExport: {}), live: LiveDoor(isRecording: true) {}) {}.mainBar(filmsItself: true)
        },
    ]

    private static let hit = stroke(9, .forehand, 1_540)

    private static func stroke(_ t: Double, _ kind: StrokeKind?, _ dps: Double?, isSettled: Bool = true) -> LiveHit {
        LiveHit(id: t, t: t, kind: kind, confidence: nil, peakDPS: dps, isSettled: isSettled)
    }

    private static func playing(_ signal: LiveSignal, _ hit: LiveHit?, bpm: Int = 142, joinedLate: Bool = false, measuresSwing: Bool = true, web: LiveWeb? = nil,
                                isMeasured: Bool = true) -> LiveState {
        LiveState(stage: .playing, signal: signal, delay: signal == .waiting ? nil : LiveDelay(held: 1.5, trip: isMeasured ? 0.2 : nil), latest: hit, strokes: hit == nil ? 0 : 24, joinedLate: joinedLate, bpm: signal == .waiting ? nil : bpm,
                  seconds: 274, measuresSwing: measuresSwing, web: web)
    }

    private static func over(_ stage: LiveState.Stage, isReachable: Bool = true) -> LiveState {
        LiveState(stage: stage, isReachable: isReachable, strokes: 24, kinds: [.init(kind: .forehand, count: 13), .init(kind: .backhand, count: 8), .init(kind: .overhead, count: 2), .init(kind: .unknown, count: 1)])
    }

    private static func page(_ name: String, _ state: LiveState, isWide: Bool = false, isSmall: Bool = false) -> GalleryPage {
        GalleryPage(name, isWide: isWide, seconds: 0.5) { _ in
            let hits = hits(state)
            // Nothing has come yet: the picture of the first seconds.
            let isEmpty = state.signal == .waiting || (isLost(state) && hits.isEmpty)
            LiveScreen(state: state, act: { _ in }) {
                LiveCurvePicture(samples: isEmpty ? [] : wrist(until: isLost(state) ? 7 : state.signal == .late ? 9.4 : 10, hits: state.measuresSwing ? hits : [stroke(5.8, .backhand, 420), stroke(9, .backhand, 510)]),
                                 hits: hits, right: isEmpty ? nil : 10, top: 1_540)
            }
            // The smallest iPhone, with its clock above.
            .frame(width: isSmall ? 375 : nil, height: isSmall ? 647 : nil)
        }
    }

    private static func isLost(_ state: LiveState) -> Bool { if case .lost = state.signal { return true } else { return false } }

    private static func hits(_ state: LiveState) -> [LiveHit] {
        guard let last = state.latest else { return [] }
        return last.t > 6 ? [stroke(5.8, .backhand, last.peakDPS.map { _ in 1_180 }), last] : [last]
    }

    /// As fast at every stroke as the number beside it says.
    private static func wrist(until end: Double, hits: [LiveHit]) -> [MotionSample] {
        (0..<Int(end * 100)).map { index in
            let t = Double(index) / 100
            let swings: Double = hits.reduce(0) { sum, hit in sum + (hit.peakDPS ?? 0) * .pi / 180 * exp(-pow((t - hit.t) / 0.1, 2)) }
            return MotionSample(t: t, seq: UInt32(index), acc: .zero, gyro: Vec3(x: 0, y: Float(1.2 + sin(t * 5)), z: Float(swings)), gravity: .zero, quat: .zero)
        }
    }
}
