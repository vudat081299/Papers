import SwiftUI

/// Between Start and Stop: what matters from the court is large, the rest stands in corners.
@MainActor
struct FilmingScreen: View {
    let state: FilmingState
    let now: Date
    let place: PicturePlace
    let act: (CaptureAction) -> Void
    @State private var asksToStop: Bool
    @Environment(\.verticalSizeClass) private var height

    /// `asksToStop`: with the question open already.
    init(state: FilmingState, now: Date, place: PicturePlace, asksToStop: Bool = false, act: @escaping (CaptureAction) -> Void) {
        self.state = state
        self.now = now
        self.place = place
        self.act = act
        _asksToStop = State(initialValue: asksToStop)
    }

    private var isWide: Bool { height == .compact }

    var body: some View {
        let scene = state.scene(at: now)
        // The question stays open while an alarm comes or goes behind it.
        ZStack {
            if let signal = scene.loud {
                AlarmView(signal: signal, remark: state.stillFilming(at: now)) { FilmingButtons(state: state, turn: state.turn, act: act, onStop: askToStop) }
                    .padding(EdgeInsets(field: place))
            } else if scene == .paused {
                PausedView(state: state, now: now, act: act, onStop: askToStop).padding(EdgeInsets(field: place))
            } else if isWide {
                wide(scene)
            } else {
                tall(scene)
            }
        }
        .onChange(of: asksToStop) { act(.asking(asksToStop)) }
        .confirmationDialog("Dừng quay?", isPresented: $asksToStop, titleVisibility: .visible) {
            Button("Stop", role: .destructive) { act(.stop) }
            if state.canPause { Button("Tạm dừng") { act(.pause) } }
            Button("Không dừng", role: .cancel) {}
        } message: { Text(question) }
    }

    private var question: String {
        let end = "Stop kết thúc buổi ở cả iPhone và Watch."
        if state.pause == .player { return state.watch == nil ? "Stop kết thúc buổi này." : end }
        if state.watch == nil { return "Máy vẫn đang quay. Chỉ nghỉ một lúc thì bấm Tạm dừng." }
        return "Máy vẫn đang quay. \(end) Vỗ tay ba cái trước máy ngay bây giờ rồi bấm Stop: hai cụm vỗ tay giúp khớp giờ chắc hơn."
    }

    private func askToStop() { asksToStop = true }

    // MARK: On its side

    private func wide(_ scene: FilmingScene) -> some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: Space.m) {
                FilmingStatus(state: state, scene: scene)
                PanelScroll { FilmingNotes(state: state, scene: scene, act: act) }.frame(maxWidth: 380)
                bottom(scene)
            }
            .frame(maxWidth: .infinity)
            .padding(EdgeInsets(field: place))
            .background(alignment: .bottom) { shade }
            if let turn = scene.turn {
                TurnView(turn: turn, act: act)
                    .frame(width: place.panelWidth)
                    .padding(.vertical, Space.xl)
                    .padding(.leading, PicturePlace.gap)
                    .padding(.trailing, place.safe.maxX == place.display.width ? Space.xl : 0)
                    .background { Palette.scrim.opacity(0.8).ignoresSafeArea() }
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    @ViewBuilder private func bottom(_ scene: FilmingScene) -> some View {
        if scene.turn == nil {
            HStack(alignment: .bottom, spacing: Space.m) {
                clock
                Spacer(minLength: 0)
                buttons(scene).fixedSize()
            }
        } else {
            clock
            buttons(scene)
        }
    }

    /// White words on a bright picture need it.
    private var shade: some View {
        LinearGradient(colors: [.clear, Palette.scrim.opacity(0.85)], startPoint: UnitPoint(x: 0.5, y: 0.4), endPoint: .bottom).ignoresSafeArea()
    }

    // MARK: Upright

    private func tall(_ scene: FilmingScene) -> some View {
        VStack(spacing: 0) {
            FilmingStatus(state: state, scene: scene)
                .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
                .padding(Space.l)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .frame(height: place.above().height)
            VStack(alignment: .leading, spacing: Space.m) {
                clock
                PanelScroll {
                    if let turn = scene.turn { TurnText(turn: turn) }
                    FilmingNotes(state: state, scene: scene, act: act)
                }
                if let turn = scene.turn { Button(turn.button) { act(turn.action) }.buttonStyle(.field) }
                buttons(scene)
            }
            .padding(Space.l)
        }
    }

    // MARK: Both

    @ViewBuilder private var clock: some View {
        if let seconds = state.filmed(at: now) { FilmingClock(seconds: seconds, kept: state.kept(at: now)) }
    }

    @ViewBuilder private func buttons(_ scene: FilmingScene) -> some View {
        if case .busy = scene {
            ProgressView().controlSize(.large).frame(minWidth: Touch.field, minHeight: Touch.field)
        } else {
            FilmingButtons(state: state, act: act, onStop: askToStop)
        }
    }
}

private extension EdgeInsets {
    /// Clear of the coloured edge and of the round corners of the display, wherever the display itself leaves no room.
    init(field place: PicturePlace) {
        func rest(_ inset: CGFloat) -> CGFloat { max(0, Space.xl - inset) }
        self.init(top: rest(place.safe.minY), leading: rest(place.safe.minX),
                  bottom: rest(place.display.height - place.safe.maxY), trailing: rest(place.display.width - place.safe.maxX))
    }
}

@MainActor
private struct FilmingClock: View {
    let seconds: Double
    /// How much of it is stored, when that is not everything.
    let kept: String?
    @ScaledMetric(relativeTo: .largeTitle) private var size: CGFloat = 80

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(Format.clock(seconds))
                .font(.system(size: size, weight: .bold)).monospacedDigit().tracking(-3)
                .lineLimit(1).minimumScaleFactor(0.4)
                .accessibilityLabel("Đã quay \(Format.spokenDuration(seconds))")
            if let kept { Text(kept).font(.headline).monospacedDigit().fixedSize(horizontal: false, vertical: true) }
            Text("Đừng khoá máy, khoá là ngừng quay").font(.subheadline.weight(.medium)).fixedSize(horizontal: false, vertical: true)
        }
        .foregroundStyle(.white)
    }
}
