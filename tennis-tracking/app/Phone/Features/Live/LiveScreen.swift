import SwiftUI
import TennisCore

enum LiveScreenAction { case close, start, stop, openSession, account }

/// Made to be read by somebody the phone is held out to, or on a wall: the last stroke is as large as it fits, the wrist moves below it.
/// Before the first number everything already has its place, so nothing moves when the numbers come.
@MainActor
struct LiveScreen<Curve: View>: View {
    let state: LiveState
    let act: (LiveScreenAction) -> Void
    @ViewBuilder let curve: Curve
    @Environment(\.verticalSizeClass) private var height

    private var isWide: Bool { height == .compact }

    var body: some View {
        VStack(spacing: isWide ? Space.s : Space.l) {
            topBar
            if let web = state.web { LiveWebLine(web: web) { act(.account) } }
            switch state.stage {
            case .ready, .opening, .playing: if isWide { wide } else { tall }
            case .stopping, .receiving, .finished: LiveTransfer(state: state) { act(.openSession) }
            }
        }
        .padding(.horizontal, isWide ? Space.l : Space.page)
        .padding(.vertical, Space.s)
        // The stroke fills the screen already, and a page that scrolls cannot be shown to anybody.
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .nightScreen()
    }

    private var topBar: some View {
        HStack(spacing: Space.m) {
            Button { act(.close) } label: {
                Image(systemName: "xmark").font(.system(size: 17, weight: .semibold)).foregroundStyle(Palette.onNight)
                    .frame(width: Touch.small, height: Touch.small)
                    .background(Palette.nightGlass, in: Circle())
            }
            .accessibilityLabel("Đóng")
            if state.stage == .playing { LiveSignalLine(signal: state.signal) } else { Text("Xem trực tiếp").font(.subheadline.weight(.semibold)) }
            Spacer(minLength: 0)
            if state.isMadeUp { Text("Số dựng sẵn").font(.footnote.weight(.semibold)).foregroundStyle(Palette.nightAmber) }
            if state.stage == .playing, let seconds = state.seconds {
                Text(Format.clock(seconds)).font(.title3.weight(.semibold).monospacedDigit()).foregroundStyle(Palette.onNightFaint)
                    .accessibilityLabel("Đã ghi \(Format.spokenDuration(seconds))")
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    // MARK: Two arrangements of the same four things

    /// The words take what they need, then the curve, and what is left goes around the words.
    private var tall: some View {
        VStack(spacing: 0) {
            Spacer(minLength: 0)
            words.layoutPriority(1)
            Spacer(minLength: Space.m)
            wrist.frame(minHeight: 90, maxHeight: 240).layoutPriority(0.5)
            LiveFacts(state: state).padding(.vertical, Space.l).fixedSize(horizontal: false, vertical: true)
            button.fixedSize(horizontal: false, vertical: true)
        }
    }

    private var wide: some View {
        HStack(alignment: .bottom, spacing: Space.xl) {
            VStack(spacing: Space.s) {
                words.frame(maxHeight: .infinity)
                LiveFacts(state: state).fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity)
            VStack(spacing: Space.m) {
                wrist
                button.frame(maxWidth: 220).fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity)
        }
    }

    @ViewBuilder private var words: some View {
        switch state.stage {
        case .ready(let problem?): LiveWords(title: "Chưa bắt đầu được") { Notice(.warning, text: problem) }
        case .ready: LiveWords(title: "Mỗi cú hiện ngay ở đây") { Text("Đeo Watch rồi bấm Start. Chỉ Watch ghi, không quay video.") }
        case .opening: LiveWords(title: "Đang mở app trên Watch…") { Text("Lần đầu, Watch có thể hỏi quyền. Hãy nhìn cổ tay để trả lời.") }
        default: LiveStrokeView(state: state)
        }
    }

    private var wrist: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(state.curveCaption).font(.footnote.weight(.medium)).foregroundStyle(Palette.onNightFaint).lineLimit(1).minimumScaleFactor(0.7)
            curve
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var button: some View {
        switch state.stage {
        case .ready(let problem): Button { act(.start) } label: { label(problem == nil ? "Start" : "Thử lại") }.buttonStyle(.field)
        case .playing: Button { act(.stop) } label: { label("Stop", isStop: true) }.buttonStyle(.stop)
        default: LiveWait()
        }
    }

    private func label(_ text: String, isStop: Bool = false) -> some View {
        HStack(spacing: Space.s) {
            RecordMark(isStop: isStop)
            Text(text)
        }
    }
}

/// In the place of the button while the Watch is busy.
@MainActor
struct LiveWait: View {
    var body: some View {
        Button {} label: { ProgressView().controlSize(.large).tint(Palette.onNight) }
            .buttonStyle(.field)
            .disabled(true)
            .accessibilityLabel("Đang đợi Watch")
    }
}
