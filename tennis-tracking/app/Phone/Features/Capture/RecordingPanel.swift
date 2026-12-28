import SwiftUI
import TennisCore

/// The clock, what to do now, and Stop.
@MainActor
struct RecordingPanel: View {
    let state: FilmingState
    /// The strip scrolls with the rest, because there is no room for it under the picture.
    var holdsStrip = false
    let act: (CaptureAction) -> Void
    @State private var asksToStop = false
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if let started = state.startedAt {
            TimelineView(.periodic(from: started, by: 1)) { context in
                clock(context.date.timeIntervalSince(started), isLarge: !needsRoom(at: context.date))
            }
        }
        // Ticks on its own: only the minute after the Watch began asks for the claps.
        TimelineView(.periodic(from: .now, by: 5)) { context in
            PanelScroll { tasks(at: context.date) }
        }
        .frame(maxHeight: .infinity)
        if state.stage == .filming { buttons } else { ProgressView().controlSize(.large).frame(minHeight: Touch.field) }
    }

    // MARK: The clock

    private func needsRoom(at now: Date) -> Bool {
        state.block != nil || !state.signal.problems.isEmpty || state.asksForClaps(at: now) || typeSize.isAccessibilitySize
    }

    private func clock(_ seconds: Double, isLarge: Bool) -> some View {
        Group {
            if isLarge { BigNumber(value: Format.clock(seconds)) } else { Text(Format.clock(seconds)).font(.title2.bold().monospacedDigit()) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Đã quay \(Format.spokenDuration(seconds))")
    }

    // MARK: What to do now

    @ViewBuilder private func tasks(at now: Date) -> some View {
        if state.stage == .filming { problems }
        if let warning = state.warning { Notice(.warning, text: warning) }
        if let block = state.block { TrialBlockText(block: block) }
        if state.asksForClaps(at: now) {
            Text("Vỗ tay ba cái").font(.title3.bold())
            ClapRhythm()
        }
        if state.isOnWrongWrist { Notice(.info, text: HandText.otherWrist) }
        if case .separate = state.watch {
            Text("Watch ghi thành phiên riêng. App sẽ ghép hai bản ghi sau.").font(.footnote).foregroundStyle(Palette.faint)
        }
        if holdsStrip { RecordingStrip(state: state) { act(.markLines) } }
        if typeSize.isAccessibilitySize { lockAdvice }
    }

    /// The button first: the large words on the screen have said what is wrong.
    @ViewBuilder private var problems: some View {
        let signal = state.signal
        if signal.tone == .waiting { Text("Chờ viền xanh rồi hãy chơi").font(.headline).foregroundStyle(Palette.warning) }
        if signal.problems.contains(where: \.canRetry) {
            Button(state.isCallingWatch ? "Đang gọi Watch…" : "Thử lại") { act(.callWatch) }
                .buttonStyle(.secondary(.white))
                .disabled(state.isCallingWatch)
        }
        ForEach(signal.problems) { Text($0.text).font(.subheadline) }
    }

    // MARK: Buttons that never scroll away

    @ViewBuilder private var buttons: some View {
        if let block = state.block {
            Button(block.isRunning ? "Xong lượt" : "Bắt đầu lượt") { act(block.isRunning ? .finishBlock : .beginBlock) }.buttonStyle(.field)
        }
        // A trial has one button more, so these two share a row.
        let layout = state.block != nil && !typeSize.isAccessibilitySize ? AnyLayout(HStackLayout(spacing: Space.s)) : AnyLayout(VStackLayout(spacing: Space.s))
        layout {
            Button { act(.dim(true)) } label: {
                Text("Tắt màn hình").frame(minHeight: state.block == nil ? Touch.button : Touch.field)
            }
            .buttonStyle(.secondary(.white))
            stop
        }
        if !typeSize.isAccessibilitySize { lockAdvice.multilineTextAlignment(.center) }
    }

    private var lockAdvice: some View {
        Text("Đừng bấm nút khoá máy: khoá là ngừng quay.").font(.footnote).fixedSize(horizontal: false, vertical: true)
    }

    private var stop: some View {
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

/// The block being played in a trial. Says which way to play, never how the trial is going.
@MainActor
private struct TrialBlockText: View {
    let block: BlockCue

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("Lượt \(block.number)/\(block.total) · \(block.strokes) cú").font(.subheadline.monospacedDigit()).foregroundStyle(Palette.faint)
            Text(block.title).font(.title2.bold())
            Text(block.way).font(.subheadline)
            Text("Bấm được cả trên Watch.").font(.footnote).foregroundStyle(Palette.faint)
        }
    }
}
