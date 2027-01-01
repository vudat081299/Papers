import SwiftUI

/// A screen about a clip. Upright: the picture and its controls, then the page. On its side: the picture as large as it can be, with the controls
/// on one side and `side` on the other, so that nothing lies over the lines.
@MainActor
struct ClipScreen<Track: View, Side: View, Page: View>: View {
    enum Picture {
        /// Nothing was filmed: only the timeline is drawn, as high as it is by itself.
        case missing
        /// With the controls and the timeline under it.
        case full
        /// The page needs the room and shows the timeline itself; on a low phone the controls lie on the picture.
        case short
    }

    let clip: ClipPlayer
    /// Length of one frame, seconds.
    let frame: Double
    let picture: Picture
    /// How far a drag over the picture goes.
    let reach: ClipPicture.Reach
    /// What the button to come closer goes to.
    let focus: PictureFocus?
    /// Under the picture, never over the players. `nil` when the Watch says nothing about the video.
    let moment: MomentStrip?
    private let track: Track
    private let side: Side
    private let page: Page
    @Binding private var framing: PictureFraming

    init(_ clip: ClipPlayer, frame: Double, picture: Picture = .full, reach: ClipPicture.Reach = .stroke, focus: PictureFocus? = nil,
         moment: MomentStrip? = nil,
         framing: Binding<PictureFraming>,
         @ViewBuilder track: () -> Track, @ViewBuilder side: () -> Side, @ViewBuilder page: () -> Page) {
        self.clip = clip
        self.frame = frame
        self.picture = picture
        self.reach = reach
        self.focus = focus
        self.moment = moment
        _framing = framing
        self.track = track()
        self.side = side()
        self.page = page()
    }

    private static var hasTrack: Bool { Track.self != EmptyView.self }

    var body: some View {
        GeometryReader { proxy in
            switch picture {
            case .missing: unfilmed
            case .full, .short:
                if proxy.size.width > proxy.size.height { lying } else { upright(controlsOver: picture == .short && isLow(proxy)) }
            }
        }
        .background(Palette.scrim.ignoresSafeArea())
    }

    private var video: some View { ClipPicture(clip: clip, focus: focus, reach: reach, framing: $framing) }

    // MARK: Upright

    private var unfilmed: some View {
        PictureStage {
            track
                .padding(.horizontal, Space.page).padding(.top, Space.s).padding(.bottom, Radius.page + Space.l)
                .background { NightGround().ignoresSafeArea(edges: .top) }
        } page: { page }
    }

    /// `isOver`: the controls lie on the picture.
    private func upright(controlsOver isOver: Bool) -> some View {
        let controls = ClipControls(clip: clip, frame: frame, framing: $framing)
        return PictureStage {
            VStack(spacing: Space.m) {
                VStack(spacing: Space.s) {
                    video.aspectRatio(16 / 9, contentMode: .fit)
                        .overlay(alignment: .bottom) { if isOver { controls.padding(Space.s) } }
                        .padding(.horizontal, Space.l)
                    if let moment { moment.padding(.horizontal, Space.page) }
                }
                if !isOver { controls.padding(.horizontal, Space.l) }
                if Self.hasTrack, picture != .short { track.frame(maxHeight: 76).padding(.horizontal, Space.page) }
            }
            .padding(.top, Space.xs)
            .padding(.bottom, Radius.page + Space.m)
        } page: { page }
    }

    /// Lower than this, the facts of a stroke and the controls do not both fit under the picture.
    private static var lowPhone: CGFloat { 760 }

    private func isLow(_ proxy: GeometryProxy) -> Bool {
        proxy.size.height + proxy.safeAreaInsets.top + proxy.safeAreaInsets.bottom < Self.lowPhone
    }

    // MARK: On its side

    private var lying: some View {
        HStack(spacing: Space.s) {
            ClipControls(clip: clip, frame: frame, framing: $framing, isUpright: true)
            VStack(spacing: Space.xs) {
                video.aspectRatio(16 / 9, contentMode: .fit)
                moment
                if Self.hasTrack { track.frame(height: 48) }
            }
            .frame(maxWidth: .infinity)
            side
        }
        .padding(.horizontal, Space.s)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .foregroundStyle(Palette.onNight)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .environment(\.colorScheme, .dark)
        .tint(Palette.onNight)
    }
}
