import SwiftUI

/// The session from left to right: tall where a ball was in play, low where it was filmed without one, nothing where nothing is stored.
@MainActor
struct PlayStrip: View {
    let timeline: PlayTimeline
    /// The play that is shown now, and where in the session the video stands.
    var current: Int?
    var playhead: Double?
    var height: CGFloat = 40
    /// Where there is less room than `height`.
    var least: CGFloat?

    var body: some View {
        VStack(spacing: Space.xs) {
            Canvas { context, size in draw(&context, size) }.frame(minHeight: least ?? height, maxHeight: height)
            HStack {
                Text(playhead.map { Format.clock($0) } ?? "phút 0")
                Spacer()
                Text(Format.clock(timeline.seconds))
            }
            .font(.caption.weight(.medium).monospacedDigit()).foregroundStyle(Palette.faint)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(timeline.plays.count) đoạn, \(timeline.headline)")
    }

    private func draw(_ context: inout GraphicsContext, _ size: CGSize) {
        let scale: CGFloat = size.width / CGFloat(max(1, timeline.seconds))
        func bar(_ from: Double, _ to: Double, share: CGFloat, _ color: Color) {
            // A short play of a long session must not vanish.
            let width: CGFloat = max(1.5, CGFloat(to - from) * scale)
            let tall: CGFloat = size.height * share
            let box = CGRect(x: min(size.width - width, CGFloat(from) * scale), y: (size.height - tall) / 2, width: width, height: tall)
            context.fill(Path(roundedRect: box, cornerRadius: min(2, width / 2)), with: .color(color))
        }
        context.fill(Path(CGRect(x: 0, y: size.height / 2 - 0.5, width: size.width, height: 1)), with: .color(Palette.muted))
        for range in timeline.stored { bar(range.lowerBound, range.upperBound, share: 0.24, Palette.muted) }
        for play in timeline.plays {
            let isDim = current != nil && current != play.id
            bar(play.start, play.end, share: play.isSure ? 0.8 : 0.5, isDim ? Palette.jadeSoft : Palette.jade)
        }
        guard let playhead else { return }
        bar(playhead, playhead, share: 1, Palette.coral)
        // A knob to hold, whole at both ends too.
        let knob: CGFloat = 18
        let x = min(max(CGFloat(playhead) * scale, knob / 2), size.width - knob / 2)
        context.fill(Path(ellipseIn: CGRect(x: x - knob / 2, y: (size.height - knob) / 2, width: knob, height: knob)), with: .color(Palette.ink))
    }
}

/// The strip under a video: a finger slides through the whole session.
@MainActor
struct PlaySlider: View {
    let clip: ClipPlayer
    let timeline: PlayTimeline
    let current: Int?
    @GestureState private var isDragging = false

    var body: some View {
        let now = timeline.sessionTime(ofMovie: clip.time)
        PlayStrip(timeline: timeline, current: current, playhead: now, height: Touch.small, least: Space.xl)
            .overlay {
                GeometryReader { proxy in
                    Color.clear.contentShape(Rectangle())
                        .gesture(DragGesture(minimumDistance: 0)
                            .updating($isDragging) { _, isDragging, _ in isDragging = true }
                            .onChanged { slide(to: Double($0.location.x / max(1, proxy.size.width)) * timeline.seconds) })
                }
            }
            // Also when the system takes the drag away.
            .onChange(of: isDragging) { if !isDragging { clip.endSlide() } }
            .accessibilityElement()
            .accessibilityLabel("Vị trí trong buổi")
            .accessibilityValue("Phút \(Format.clock(now))")
            .accessibilityAdjustableAction { way in
                slide(to: now + (way == .increment ? 15 : -15))
                clip.endSlide()
            }
    }

    private func slide(to second: Double) { clip.slide(to: timeline.movieTime(ofSession: second)) }
}

/// One play in a list.
@MainActor
struct PlayRow: View {
    let play: PlayTimeline.Play
    let timeline: PlayTimeline
    /// From its number to its words.
    static let lead = 28 + Space.m

    var body: some View {
        HStack(spacing: Space.m) {
            Text("\(play.id)").font(.subheadline.weight(.semibold).monospacedDigit()).foregroundStyle(Palette.faint).frame(minWidth: 28, alignment: .leading)
            LargeTextStack(spacing: Space.s, stacked: 2) {
                TwoLines("Phút \(Format.clock(play.start))", detail).monospacedDigit().frame(maxWidth: .infinity, alignment: .leading)
                Text(Format.exactDuration(play.seconds)).font(.subheadline.weight(.semibold).monospacedDigit())
            }
        }
        .foregroundStyle(Palette.ink)
        .frame(minHeight: Touch.small)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    private var detail: String {
        [timeline.startedAt.map { "lúc " + Format.time($0.addingTimeInterval(play.start)) }, play.strokes > 0 ? "\(play.strokes) cú" : nil,
         play.isSure ? nil : "chưa chắc"].compactMap { $0 }.joined(separator: " · ")
    }
}
