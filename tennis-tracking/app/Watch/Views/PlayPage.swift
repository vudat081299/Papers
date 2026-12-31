import SwiftUI
import TennisCore

/// The first page during play. It picks the face that matters now; a tap anywhere on it is a Mark.
struct PlayPage: View {
    let recording: Recording
    @Environment(WatchModel.self) private var model
    @State private var isJustMarked = false

    var body: some View {
        face
            .contentShape(Rectangle())
            // A swipe to the next page is not a tap. The buttons of a face keep their own taps.
            .onTapGesture { if model.claps.felt == nil { mark() } }
            .accessibilityAction(named: "Mark", mark)
            .besideClock { if shown != .marked, shown != .alarm { RecordingSign(caution: cautions.first) } }
            .task(id: recording.marks.count) {
                try? await Task.sleep(for: .seconds(1.6))
                if !Task.isCancelled { isJustMarked = false }
            }
    }

    @ViewBuilder
    private var face: some View {
        switch shown {
        case .marked:
            MarkedFace(summary: recording.summary)
        case .claps:
            ClapFace(felt: model.claps.felt ?? 0, skip: model.claps.end)
        case .block:
            if let block = model.block {
                BlockFace(block: block, swings: model.blockSwings, press: model.blockPress, alarm: alarm, summary: recording.summary, act: model.pressBlock)
            }
        case .alarm:
            if let alarm { AlarmFace(alarm: alarm, startedAt: startedAt, summary: recording.summary, mark: mark) }
        case .playing:
            PlayingFace(startedAt: startedAt, summary: recording.summary, note: model.phoneNote, isOpening: model.ask.waiting == .goOn, mark: mark) {
                Task { await model.goOnFilming() }
            }
        }
    }

    private var shown: PlayFace {
        PlayFace(isJustMarked: isJustMarked, isListening: model.claps.felt != nil, hasBlock: model.block != nil, issues: model.issues)
    }

    private var startedAt: Date { recording.startedAt ?? Date() }
    private var cautions: [Caution] { model.recordingCautions }
    private var alarm: Caution? { cautions.first { $0.isAlarm } }

    private func mark() { if model.mark() { isJustMarked = true } }
}
