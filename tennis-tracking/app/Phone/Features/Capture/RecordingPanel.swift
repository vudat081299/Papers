import SwiftUI

/// The clock, what to do now, and Stop.
@MainActor
struct RecordingPanel: View {
    let state: RecordingState
    let act: (CaptureAction) -> Void
    @State private var asksToStop = false

    var body: some View {
        if let started = state.startedAt {
            TimelineView(.periodic(from: started, by: 1)) { context in
                clock(context.date.timeIntervalSince(started))
            }
        }
        // Ticks on its own: only the minute after the Watch began asks for the claps.
        TimelineView(.periodic(from: .now, by: 5)) { context in
            ScrollView {
                VStack(alignment: .leading, spacing: Space.s) { tasks(at: context.date) }
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
        .frame(maxHeight: .infinity)
        if state.stage == .filming { buttons } else { ProgressView().controlSize(.large).frame(minHeight: Touch.field) }
    }

    private func clock(_ seconds: Double) -> some View {
        Group {
            // A trial or a problem needs the room more.
            if state.block == nil, state.signal.problems.isEmpty {
                BigNumber(value: Format.clock(seconds))
            } else {
                Text(Format.clock(seconds)).font(.title2.bold().monospacedDigit())
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Đã quay \(Format.spokenDuration(seconds))")
    }

    @ViewBuilder private func tasks(at now: Date) -> some View {
        if state.stage == .filming { problems }
        if let warning = state.warning { Notice(.warning, text: warning) }
        if let block = state.block { TrialBlockCard(block: block, act: act) }
        if state.asksForClaps(at: now) {
            Text("Vỗ tay ba cái").font(.title3.bold())
            ClapRhythm()
        }
        if state.isOnWrongWrist { Notice(.info, text: HandText.otherWrist) }
        if case .separate = state.watch {
            Text("Watch ghi thành phiên riêng. App sẽ ghép hai bản ghi sau.").font(.footnote).foregroundStyle(Palette.faint)
        }
    }

    @ViewBuilder private var problems: some View {
        let signal = state.signal
        if signal.tone == .waiting { Text("Chờ viền xanh rồi hãy chơi").font(.headline).foregroundStyle(Palette.warning) }
        ForEach(signal.problems) { Text($0.text).font(.subheadline) }
        if signal.problems.contains(where: \.canRetry) {
            Button(state.isCallingWatch ? "Đang gọi Watch…" : "Thử lại") { act(.callWatch) }
                .buttonStyle(.secondary(.white))
                .disabled(state.isCallingWatch)
        }
    }

    @ViewBuilder private var buttons: some View {
        Button { act(.dim(true)) } label: { Label("Tắt màn hình", systemImage: "moon.fill") }.buttonStyle(.secondary(.white))
        Text("Đừng bấm nút khoá máy: khoá là ngừng quay.").font(.footnote).multilineTextAlignment(.center)
        Button("Stop") { asksToStop = true }
            .buttonStyle(.stop)
            // The alarm behind it is red as well.
            .overlay { RoundedRectangle(cornerRadius: Radius.button, style: .continuous).strokeBorder(.white.opacity(state.signal.isLoud ? 0.9 : 0), lineWidth: 2) }
            .confirmationDialog("Dừng quay?", isPresented: $asksToStop, titleVisibility: .visible) {
                Button("Stop", role: .destructive) { act(.stop) }
                Button("Quay tiếp", role: .cancel) {}
            } message: {
                Text("Nhớ vỗ tay ba cái trước máy một lần nữa rồi hãy dừng. Hai cụm vỗ tay giúp khớp giờ chắc hơn.")
            }
    }
}

@MainActor
struct RecordingHeader: View {
    let state: RecordingState
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: Space.s) {
            Image(systemName: state.pause == nil ? "circle.fill" : "pause.circle.fill")
                .foregroundStyle(state.pause == nil ? Palette.danger : .white)
                .symbolEffect(.pulse, isActive: state.stage == .filming && state.pause == nil && !reduceMotion)
                .accessibilityHidden(true)
            Text(state.title).accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
        }
        .font(.headline)
        .frame(minHeight: Touch.small)
    }
}

/// Under the picture: is everything running, and for how long.
@MainActor
struct RecordingStrip: View {
    let state: RecordingState
    let onMarkLines: () -> Void

    var body: some View {
        VStack(spacing: Space.xs) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Space.l) {
                    running
                    room
                }
                VStack(spacing: Space.xs) {
                    HStack(spacing: Space.l) { running }
                    HStack(spacing: Space.l) { room }
                }
            }
            .font(.subheadline.weight(.medium).monospacedDigit())
            .padding(.top, Space.xs)
            Button("Máy xê dịch? Đánh dấu lại vạch", action: onMarkLines)
                .buttonStyle(.text(Palette.ink))
                .disabled(state.stage != .filming)
        }
    }

    @ViewBuilder private var running: some View {
        check("Camera", state.pause == nil)
        check("Watch", state.watch.hasRecording)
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
            Image(systemName: isRunning ? "checkmark" : "xmark").font(.footnote.bold()).foregroundStyle(isRunning ? Palette.good : Palette.ink)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(name): \(isRunning ? "đang chạy" : "không chạy")")
    }
}
