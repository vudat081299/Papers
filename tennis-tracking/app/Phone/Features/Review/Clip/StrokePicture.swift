import SwiftUI

/// A small still of the video at the moment of a stroke.
@MainActor
struct StrokePicture: View {
    static let size = CGSize(width: 92, height: 56)

    let url: URL
    /// Movie seconds.
    let time: Double
    @State private var picture: CGImage?
    @Environment(\.displayScale) private var scale

    var body: some View {
        Palette.sunken
            .overlay { if let picture { Image(decorative: picture, scale: 1).resizable().aspectRatio(contentMode: .fill) } }
            .frame(width: Self.size.width, height: Self.size.height)
            .clipped()
            .task(id: time) {
                let largest = CGSize(width: Self.size.width * 1.2 * scale, height: Self.size.height * 1.2 * scale)
                let loaded = await VideoFrameReader.thumbnail(of: url, near: time, largest: largest)
                if !Task.isCancelled { picture = loaded }
            }
    }
}
