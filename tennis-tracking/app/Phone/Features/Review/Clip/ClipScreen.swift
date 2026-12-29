import SwiftUI

/// A screen about a clip. Upright: the picture and its controls, then the page. On its side: the picture as large as it can be, with the controls
/// on one side and `side` on the other, so that nothing lies over the lines.
@MainActor
struct ClipScreen<Track: View, Side: View, Page: View>: View {
    enum Picture {
        /// Nothing was filmed: only the timeline is drawn, as high as it is by itself.
        case missing
        /// From edge to edge, with the controls and the timeline under it.
        case wide
        /// Up behind the navigation bar, with the controls on its lower part. The page shows the timeline itself.
        case tall
    }

    let clip: ClipPlayer
    /// Length of one frame, seconds.
    let frame: Double
    let picture: Picture
    /// What the button to come closer goes to.
    let focus: PictureFocus?
    /// Under the picture, never over the players. `nil` when the Watch says nothing about the video.
    let moment: MomentStrip?
    private let track: Track
    private let side: Side
    private let page: Page
    @Binding private var framing: PictureFraming

    init(_ clip: ClipPlayer, frame: Double, picture: Picture = .wide, focus: PictureFocus? = nil, moment: MomentStrip? = nil,
         framing: Binding<PictureFraming>,
         @ViewBuilder track: () -> Track, @ViewBuilder side: () -> Side, @ViewBuilder page: () -> Page) {
        self.clip = clip
        self.frame = frame
        self.picture = picture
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
            case .wide, .tall:
                if proxy.size.width > proxy.size.height { lying } else if picture == .wide { wide } else { tall(proxy) }
            }
        }
        .background(Palette.scrim.ignoresSafeArea())
    }

    private var video: some View { ClipPicture(clip: clip, focus: focus, framing: $framing) }

    // MARK: Upright

    private var unfilmed: some View {
        PictureStage {
            track
                .padding(.horizontal, Space.page).padding(.top, Space.s).padding(.bottom, Radius.page + Space.l)
                .background { NightGround().ignoresSafeArea(edges: .top) }
        } page: { page }
    }

    private var wide: some View {
        PictureStage {
            VStack(spacing: Space.m) {
                VStack(spacing: Space.s) {
                    video.aspectRatio(16 / 9, contentMode: .fit)
                    if let moment { moment.padding(.horizontal, Space.page) }
                }
                ClipControls(clip: clip, frame: frame, framing: $framing).padding(.horizontal, Space.l)
                if Self.hasTrack { track.frame(maxHeight: 76).padding(.horizontal, Space.page) }
            }
            .padding(.bottom, Radius.page + Space.m)
        } page: { page }
    }

    private func tall(_ proxy: GeometryProxy) -> some View {
        let whole = proxy.size.height + proxy.safeAreaInsets.top + proxy.safeAreaInsets.bottom
        // The page needs 396 points for the facts of a stroke; the picture takes what is left.
        let height: CGFloat = min(460, max(280, whole - 368))
        return PictureStage {
            VStack(spacing: 0) {
                filmed.frame(maxHeight: .infinity)
                if let moment { moment.padding(.horizontal, Space.page).padding(.vertical, 6).padding(.bottom, Radius.page) }
            }
            .frame(height: height)
        } page: { page }
        .ignoresSafeArea(edges: .top)
    }

    /// The picture with its controls. The round corners of the page lie over it only when no numbers are between the two.
    private var filmed: some View {
        video
            .overlay(alignment: .top) {
                LinearGradient(colors: [Palette.scrim.opacity(0.7), .clear], startPoint: .top, endPoint: .bottom).frame(height: 140).allowsHitTesting(false)
            }
            .overlay(alignment: .bottom) {
                ClipControls(clip: clip, frame: frame, framing: $framing).padding(.horizontal, Space.l).padding(.bottom, moment == nil ? Radius.page + 14 : Space.s)
            }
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
