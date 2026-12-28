import SwiftUI

/// A screen about a clip. Upright: the picture, its timeline, then everything else. On its side: the picture fills the screen,
/// with the timeline and `side` on top of it. Without a picture there is no black box, only the timeline.
@MainActor
struct ClipScreen<Track: View, Side: View, Details: View>: View {
    let clip: ClipPlayer
    let frame: Double
    let isFilmed: Bool
    let track: Track
    let side: Side
    let details: (CGSize) -> Details

    /// `details` receives the size of the whole screen.
    init(_ clip: ClipPlayer, frame: Double, isFilmed: Bool = true, @ViewBuilder track: () -> Track, @ViewBuilder side: () -> Side,
         @ViewBuilder details: @escaping (CGSize) -> Details) {
        self.clip = clip
        self.frame = frame
        self.isFilmed = isFilmed
        self.track = track()
        self.side = side()
        self.details = details
    }

    var body: some View {
        GeometryReader { proxy in
            if isFilmed, proxy.size.width > proxy.size.height {
                lying
            } else {
                upright(proxy.size)
            }
        }
        .screenBackground()
    }

    private func upright(_ size: CGSize) -> some View {
        VStack(spacing: 0) {
            Group {
                if isFilmed {
                    VStack(spacing: 0) {
                        ClipPicture(clip: clip).aspectRatio(16 / 9, contentMode: .fit)
                        ClipDeck(clip: clip, frame: frame) { track }
                    }
                } else {
                    track.frame(height: 96).padding(.horizontal, Space.l).padding(.top, Space.s)
                }
            }
            .background(FigureGround())
            .overlay(alignment: .bottom) { Hairline() }
            details(size).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        }
    }

    private var lying: some View {
        ZStack(alignment: .bottom) {
            ClipPicture(clip: clip).ignoresSafeArea()
            HStack(alignment: .bottom, spacing: Space.s) {
                ClipDeck(clip: clip, frame: frame, isFlat: true) { track }
                    .background(Palette.surface.opacity(0.8), in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
                side
            }
            .padding([.horizontal, .bottom], Space.s)
            .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        }
        .environment(\.colorScheme, .dark)
        // The dark scheme only reaches a bar with a background; without it the title is black on the video.
        .toolbarBackground(Color.black.opacity(0.5), for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .toolbarColorScheme(.dark, for: .navigationBar)
    }
}
