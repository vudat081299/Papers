import SwiftUI
import TennisCore

/// The camera screen before and during a recording, drawn from values. `camera` is the live picture, or any picture in its place.
@MainActor
struct CameraScreen<Camera: View>: View {
    enum Stage { case setup(SetupState), filming(FilmingState) }

    let stage: Stage
    /// Drawn over the picture once the lines are marked.
    var calibration: CalibrationRecord?
    var isDimmed = false
    /// The step of the set-up to begin with; `nil` for the list.
    var step: SetupStep?
    let act: (CaptureAction) -> Void
    @ViewBuilder let camera: Camera
    @State private var showsGuide = true
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        FieldLayout {
            header
            ZStack {
                // Hidden, not removed: the camera's view has to outlive an alarm.
                picture.opacity(loud == nil ? 1 : 0).accessibilityHidden(loud != nil)
                if let loud { SignalView(signal: loud).frame(maxHeight: isCrowded ? 240 : 320) }
            }
            if !isCrowded { controls }
        } panel: {
            switch stage {
            case .setup(let state): SetupPanel(state: state, showsGuide: $showsGuide, open: step, holdsControls: isCrowded, act: act)
            case .filming(let state): RecordingPanel(state: state, holdsStrip: isCrowded, act: act)
            }
        }
        .fieldScreen(signal?.background ?? .black)
        .edgeFrame(signal?.rim)
        .overlay {
            if isDimmed, case .filming(let state) = stage { DimmedView(state: state) { act(.dim(false)) } }
        }
    }

    /// Very large text on an upright phone: what stands under the picture moves into the part that scrolls.
    private var isCrowded: Bool { typeSize.isAccessibilitySize && height != .compact }

    private var signal: CourtSignal? {
        guard case .filming(let state) = stage, state.stage == .filming else { return nil }
        return state.signal
    }

    /// Takes the place of the picture.
    private var loud: CourtSignal? { signal.flatMap { $0.isLoud ? $0 : nil } }

    // MARK: Above the picture

    @ViewBuilder private var header: some View {
        switch stage {
        case .setup:
            HStack(spacing: Space.xs) {
                Button { act(.close) } label: {
                    Image(systemName: "xmark").font(.headline).frame(width: Touch.small, height: Touch.small).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Đóng")
                Text("Chuẩn bị quay").font(.headline).accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
            }
        case .filming(let state): RecordingHeader(state: state, onMarkLines: isCrowded ? nil : { act(.markLines) })
        }
    }

    // MARK: The picture

    private var picture: some View {
        ZStack {
            Color.black
            camera
            lines
            if case .setup(let state) = stage {
                if !state.isCameraReady { ProgressView().tint(.white).controlSize(.large) } else if !state.isLandscape { TurnPhone() }
            }
        }
        .aspectRatio(16 / 9, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: Radius.court, style: .continuous))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(pictureLabel)
    }

    @ViewBuilder private var lines: some View {
        if let calibration {
            CourtLines(lines: CourtLines.projected(calibration))
        } else if case .setup(let state) = stage, state.isLandscape, showsGuide {
            CourtLines(lines: CourtGuide.lines(corner: state.corner, lens: state.lens), isGuide: true)
            Text("Xoay máy cho vạch sân trùng khung đứt nét")
                .font(.footnote.weight(.semibold))
                .foregroundStyle(.white)
                .dynamicTypeSize(...DynamicTypeSize.xxLarge)
                .padding(.horizontal, Space.m)
                .padding(.vertical, 6)
                .background(.black.opacity(0.6), in: Capsule())
                .frame(maxHeight: .infinity, alignment: .top)
                .padding(Space.s)
        }
    }

    private var pictureLabel: String {
        if case .setup(let state) = stage, !state.isLandscape { return TurnPhone.title }
        return calibration == nil ? "Hình từ camera, có khung sân mẫu để canh" : "Hình từ camera, có vạch sân đã đánh dấu"
    }

    // MARK: Under the picture

    @ViewBuilder private var controls: some View {
        switch stage {
        case .setup(let state): PictureControls(state: state, act: act)
        case .filming(let state): RecordingStrip(state: state)
        }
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
        .background(.black.opacity(0.75))
    }
}

/// Which corner, which lens: chosen next to the picture they change.
@MainActor
struct PictureControls: View {
    let state: SetupState
    let act: (CaptureAction) -> Void

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: Space.s) {
                corner(fillsWidth: false)
                Spacer(minLength: 0)
                lens(fillsWidth: false)
            }
            VStack(spacing: Space.s) {
                corner(fillsWidth: true)
                lens(fillsWidth: true)
            }
        }
        .disabled(!state.isCameraReady)
    }

    private func corner(fillsWidth: Bool) -> some View {
        FieldChoice(title: "Góc đặt máy", options: CourtGuide.Corner.allCases.map { .init(value: $0, title: $0.title) }, selection: state.corner, fillsWidth: fillsWidth) {
            act(.turnTo($0))
        }
    }

    @ViewBuilder private func lens(fillsWidth: Bool) -> some View {
        if state.hasLensChoice {
            FieldChoice(title: "Ống kính", options: CameraLens.allCases.map { .init(value: $0, title: $0.title, detail: gain($0)) }, selection: state.lens, fillsWidth: fillsWidth) {
                act(.use($0))
            }
        }
    }

    private func gain(_ lens: CameraLens) -> String {
        lens == .ultraWide ? "thấy hết sân" : "rõ bóng, lùi \(CourtGuide.distance(lens)) m"
    }
}
