import SwiftUI
import TennisCore

/// The camera screen before and during a recording, drawn from values. `camera` is the live picture, or any picture in its place.
@MainActor
struct CameraScreen<Camera: View>: View {
    enum Stage { case setup(SetupState), filming(FilmingState) }

    let stage: Stage
    /// The claps are asked for only at first, and the clock runs.
    let now: Date
    /// Drawn over the picture once the lines are marked.
    var calibration: CalibrationRecord?
    var isDimmed = false
    /// The step of the set-up to begin with; `nil` for the list.
    var step: SetupStep?
    /// While filming: with the question of the Stop button open.
    var asksToStop = false
    let act: (CaptureAction) -> Void
    @ViewBuilder let camera: Camera
    @State private var showsGuide = true
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        GeometryReader { proxy in
            let place = PicturePlace(proxy)
            let frame = pictureFrame(place)
            ZStack(alignment: .topLeading) {
                // Hidden, not removed: the camera's view has to outlive an alarm.
                picture
                    .frame(width: frame.width, height: frame.height)
                    .clipShape(RoundedRectangle(cornerRadius: isBehind ? 0 : Radius.court, style: .continuous))
                    .offset(x: frame.minX - place.safe.minX, y: frame.minY - place.safe.minY)
                    .opacity(hidesPicture ? 0 : 1)
                    .accessibilityHidden(hidesPicture)
                // Its own size: the stack is as large as the picture, which can be larger than the display.
                controls(place).frame(width: proxy.size.width, height: proxy.size.height)
            }
            // The picture may be larger than the display, which must not move the rest.
            .frame(width: proxy.size.width, height: proxy.size.height, alignment: .topLeading)
        }
        .contentShape(Rectangle())
        .simultaneousGesture(TapGesture().onEnded { act(.touched) })
        .fieldScreen(loud?.background ?? Palette.scrim)
        .edgeFrame(rim)
        .overlay {
            if isDimmed, case .filming(let state) = stage { DimmedView(state: state, now: now) { act(.dim(false)) } }
        }
    }

    private var isWide: Bool { height == .compact }
    private var isSetup: Bool { if case .setup = stage { return true } else { return false } }

    /// Fills the display, so it has no corners of its own.
    private var isBehind: Bool { if case .filming = stage { return isWide } else { return false } }

    private func pictureFrame(_ place: PicturePlace) -> CGRect {
        isBehind ? place.behind() : isWide ? place.beside() : place.above()
    }

    private var scene: FilmingScene? {
        if case .filming(let state) = stage { return state.scene(at: now) }
        return nil
    }

    private var senses: SenseState? {
        switch stage {
        case .setup(let state): return state.senses
        case .filming(let state): return state.senses
        }
    }

    private var loud: CourtSignal? { scene?.loud }
    /// In a pause there is only the last one, which would look like filming.
    private var hidesPicture: Bool { loud != nil || scene == .paused }
    private var rim: Color? { scene?.rim }

    @ViewBuilder private func controls(_ place: PicturePlace) -> some View {
        switch stage {
        case .setup(let state): SetupScreen(state: state, place: place, showsGuide: $showsGuide, step: step, act: act)
        case .filming(let state): FilmingScreen(state: state, now: now, place: place, asksToStop: asksToStop, act: act)
        }
    }

    // MARK: The picture

    private var picture: some View {
        ZStack {
            Color.black
            camera
            lines
            if let senses { SenseMarks(state: senses) }
            if case .setup(let state) = stage {
                if !state.isCameraReady { ProgressView().tint(.white).controlSize(.large) } else if !state.isLandscape { TurnPhone() }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(pictureLabel)
    }

    @ViewBuilder private var lines: some View {
        if let calibration {
            CourtLines(lines: CourtLines.projected(calibration), taps: isSetup ? CourtLines.taps(calibration) : [])
        } else if case .setup(let state) = stage, state.isLandscape, showsGuide {
            CourtLines(lines: CourtGuide.lines(place: state.place, corner: state.corner, lens: state.lens), isGuide: true)
        }
    }

    private var pictureLabel: String {
        if case .setup(let state) = stage, !state.isLandscape { return TurnPhone.title }
        if calibration != nil { return "Hình từ camera, có vạch sân đã đánh dấu" }
        if case .setup = stage, showsGuide { return "Hình từ camera, có khung sân mẫu để canh" }
        return "Hình từ camera"
    }
}

private extension PicturePlace {
    init(_ proxy: GeometryProxy) {
        let (size, insets) = (proxy.size, proxy.safeAreaInsets)
        self.init(safe: CGRect(origin: CGPoint(x: insets.leading, y: insets.top), size: size),
                  display: CGSize(width: size.width + insets.leading + insets.trailing, height: size.height + insets.top + insets.bottom))
    }
}

private struct TurnPhone: View {
    static let title = "Xoay ngang iPhone"

    var body: some View {
        VStack(spacing: Space.s) {
            Image(systemName: "rectangle.landscape.rotate").font(.system(size: 48, weight: .semibold))
            Text(Self.title).font(.title2.bold())
            Text("Đang khoá xoay màn hình? Cứ đặt máy nằm ngang.").font(.subheadline)
        }
        .multilineTextAlignment(.center)
        .minimumScaleFactor(0.5)
        .foregroundStyle(.white)
        .padding(Space.m)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Palette.scrim.opacity(0.75))
    }
}
