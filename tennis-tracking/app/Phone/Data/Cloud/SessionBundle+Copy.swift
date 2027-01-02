import Foundation
import TennisCore

extension SessionBundle {
    /// A session as the web has it. Its times count from the beginning of the session, so here the clock of the Watch starts at 0. No film and no
    /// samples; what the phone that sent it worked out from them, as places and runs, is read from `copy` (see `rows` and `place`).
    init(copy web: WebSession) {
        self.init(info: SessionInfo(web))
        copy = web
        let hadWatch = web.durationS != nil || !web.strokes.isEmpty
        if hadWatch { manifest = MotionManifest(web) }
        film = web.filmS.map { seconds in
            FilmRecord(device: web.devices.first { $0.kind == .phone }.map(DeviceInfo.init) ?? .iPhone(id: "", model: web.phoneModel, os: nil, videoHeight: 0, frameRate: 0, audioRate: nil),
                       keeps: .all, fromT: 0, toT: seconds, withoutWatch: hadWatch ? nil : true, pausedS: web.filmPausedS)
        }
        plays = web.plays.map { PlayFile(hits: [], plays: $0.map { PlayRecord(startT: $0.startS, endT: $0.endS, hits: 0, strokes: 0, sure: $0.sure) }) }
        sync = web.syncStatus.map { SyncRecord(a: 1, b: 0, status: $0) }

        let start = (info.startedDate ?? Date(timeIntervalSince1970: 0)).timeIntervalSince1970
        func event(_ stroke: WebStroke) -> StrokeEvent {
            StrokeEvent(eventID: stroke.id, tWatch: stroke.t, tVideo: nil, peakDPS: Double(stroke.swingDPS ?? 0), kind: stroke.modelKind ?? stroke.kind, confidence: stroke.confidence ?? 1)
        }
        events = web.strokes.map(event).sorted { $0.tWatch < $1.tWatch }
        if hadWatch { strokes = StrokeFile(modelVersion: "web", strokes: web.strokes.filter { $0.modelKind != nil }.map(event)) }
        // The web does not say when the player decided, so it counts as decided when the stroke was hit: the same on every phone.
        labels = web.strokes.filter(\.corrected).map { StrokeLabel(eventID: $0.id, tWatch: $0.t, kind: $0.kind, author: "player", updatedAt: start + $0.t) }
        outcomes = web.strokes.compactMap { stroke in
            stroke.outcome.map { OutcomeRecord(eventID: stroke.id, tWatch: stroke.t, outcome: $0, updatedAt: start + stroke.t) }
        }
    }

    /// Only to look at: nothing of it can be changed, analysed or sent.
    var isCopy: Bool { copy != nil }
}

extension SessionInfo {
    init(_ web: WebSession) {
        self.init(sessionID: web.sessionID, playerID: web.playerID ?? "", racketHand: web.racketHand, watchWrist: web.watchWrist, startedAt: web.startedAt,
                  watchModel: web.watchModel, phoneModel: web.phoneModel, drill: web.drill)
    }
}

extension MotionManifest {
    fileprivate init(_ web: WebSession) {
        let end = web.durationS ?? web.strokes.map(\.t).max() ?? 0
        self.init(sessionID: web.sessionID, sampleRate: TennisConfig.sampleRate, sampleCount: 1, firstT: 0, lastT: end,
                  gaps: web.gapS.map { [MotionGap(afterSeq: 0, seconds: $0)] } ?? [], marks: web.strokes.filter(\.marked).map(\.t), chunks: [],
                  device: web.devices.first { $0.kind != .phone }.map(DeviceInfo.init), heart: web.heart.map { zip($0.t, $0.bpm).map(HeartReading.init) },
                  energyKcal: web.energyKcal.map(Double.init), distanceM: web.distanceWatchM.map(Double.init))
    }
}

extension DeviceInfo {
    fileprivate init(_ web: WebDevice) {
        self.init(id: "", kind: web.kind, maker: web.maker, model: web.model, os: web.os, placement: web.placement, axes: web.axes, note: web.note, channels: web.channels)
    }
}
