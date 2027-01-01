import AVFoundation
import SwiftUI

/// Bare video surface; the app draws its own controls so that curve and picture stay together.
@MainActor
struct PlayerSurface: UIViewRepresentable {
    let player: AVPlayer?

    func makeUIView(context: Context) -> Surface {
        let view = Surface()
        view.backgroundColor = .black
        view.playerLayer.videoGravity = .resizeAspect
        view.playerLayer.player = player
        return view
    }

    func updateUIView(_ view: Surface, context: Context) { view.playerLayer.player = player }

    final class Surface: UIView {
        override class var layerClass: AnyClass { AVPlayerLayer.self }
        var playerLayer: AVPlayerLayer { layer as! AVPlayerLayer }
    }
}

extension View {
    /// Gives `clip` the video while this screen is visible. The one place where a player is made and taken down.
    func plays(_ url: URL?, on clip: ClipPlayer) -> some View {
        onAppear { if let url { clip.open(url) } }
            // Known only once the session is read.
            .onChange(of: url) { if let url { clip.open(url) } }
            .onDisappear { clip.close() }
    }
}
