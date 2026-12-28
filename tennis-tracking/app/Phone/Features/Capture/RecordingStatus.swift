import SwiftUI

@MainActor
struct RecordingHeader: View {
    let state: FilmingState
    /// `nil` when the button stands elsewhere.
    var onMarkLines: (() -> Void)?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: Space.s) {
            Image(systemName: state.pause == nil ? "circle.fill" : "pause.circle.fill")
                .foregroundStyle(state.pause == nil && !state.signal.isLoud ? Palette.recording : .white)
                .symbolEffect(.pulse, isActive: state.stage == .filming && state.pause == nil && !reduceMotion)
                .accessibilityHidden(true)
            Text(state.title).accessibilityAddTraits(.isHeader)
            Spacer(minLength: Space.s)
            if let onMarkLines { MarkAgainButton(state: state, action: onMarkLines) }
        }
        .font(.headline)
        .frame(minHeight: Touch.small)
    }
}

private struct MarkAgainButton: View {
    let state: FilmingState
    let action: () -> Void

    var body: some View {
        Button("Máy xê dịch? Đánh dấu lại vạch", action: action)
            .buttonStyle(.text(Palette.ink))
            .multilineTextAlignment(.leading)
            .disabled(state.stage != .filming)
    }
}

/// Is everything running, and for how long.
@MainActor
struct RecordingStrip: View {
    let state: FilmingState
    /// `nil` when the button stands elsewhere.
    var onMarkLines: (() -> Void)?

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Space.l) {
                    running
                    battery
                    room
                }
                VStack(alignment: .leading, spacing: Space.xs) {
                    HStack(spacing: Space.l) {
                        running
                        battery
                    }
                    HStack(spacing: Space.l) { room }
                }
                VStack(alignment: .leading, spacing: Space.xs) {
                    HStack(spacing: Space.l) { running }
                    battery
                    room
                }
            }
            .font(.subheadline.weight(.medium).monospacedDigit())
            if let onMarkLines { MarkAgainButton(state: state, action: onMarkLines) }
        }
        .padding(.top, Space.xs)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private var running: some View {
        check("Camera", state.pause == nil)
        check("Watch", state.watch.hasRecording)
    }

    @ViewBuilder private var battery: some View {
        if let battery = state.battery { Text("Pin \(Format.percent(battery))") }
    }

    @ViewBuilder private var room: some View {
        if let minutes = state.minutesLeft {
            Text("Bộ nhớ còn \(Format.spokenDuration(minutes * 60))").accessibilityLabel("Bộ nhớ còn đủ quay \(Format.spokenDuration(minutes * 60))")
        }
        if state.droppedFrames > 0 { Text("Rớt \(state.droppedFrames) hình").foregroundStyle(Palette.warning) }
    }

    private func check(_ name: String, _ isRunning: Bool) -> some View {
        HStack(spacing: Space.xs) {
            Text(name)
            Image(systemName: isRunning ? "checkmark" : "xmark").font(.footnote.bold()).foregroundStyle(isRunning && !state.signal.isLoud ? Palette.good : Palette.ink)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(name): \(isRunning ? "đang chạy" : "không chạy")")
    }
}
