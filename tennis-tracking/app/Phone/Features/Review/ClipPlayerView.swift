import AVFoundation
import SwiftUI

/// Bare video surface; the app draws its own controls so chart and picture stay together.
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

@MainActor
struct ClipPlayerView: View {
    let clip: ClipPlayer
    @State private var scale: CGFloat = 1
    @GestureState private var pinch: CGFloat = 1

    var body: some View {
        ZStack {
            PlayerSurface(player: clip.player)
                .scaleEffect(min(4, max(1, scale * pinch)))
                .gesture(MagnifyGesture()
                    .updating($pinch) { value, state, _ in state = value.magnification }
                    .onEnded { scale = min(4, max(1, scale * $0.magnification)) })
            if clip.failed {
                ContentUnavailableView("Không mở được video", systemImage: "video.slash", description: Text("File video của buổi này có thể đã hỏng."))
                    .background(.black)
                    .foregroundStyle(.white)
            }
        }
        .aspectRatio(16 / 9, contentMode: .fit)
        .clipped()
        .onTapGesture { clip.toggle() }
        .overlay(alignment: .bottomLeading) { controls }
        .accessibilityElement(children: .contain)
    }

    private var controls: some View {
        HStack(spacing: 4) {
            Button(clip.isPlaying ? "Tạm dừng" : "Phát", systemImage: clip.isPlaying ? "pause.fill" : "play.fill") { clip.toggle() }
                .labelStyle(.iconOnly)
                .frame(width: Theme.minTouch, height: Theme.minTouch)
            Menu {
                Picker("Tốc độ phát", selection: Binding(get: { clip.speed }, set: { clip.speed = $0 })) {
                    Text("1×").tag(Float(1))
                    Text("0,5×").tag(Float(0.5))
                    Text("0,25×").tag(Float(0.25))
                }
            } label: {
                Text(clip.speed == 1 ? "1×" : clip.speed == 0.5 ? "0,5×" : "0,25×")
                    .font(.subheadline.weight(.semibold))
                    .frame(width: 52, height: Theme.minTouch)
            }
            .accessibilityLabel("Tốc độ phát")
        }
        .foregroundStyle(.white)
        .background(.black.opacity(0.45), in: Capsule())
        .padding(8)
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
