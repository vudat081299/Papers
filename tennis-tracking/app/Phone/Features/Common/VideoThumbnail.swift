import AVFoundation
import SwiftUI

/// A small picture out of a video, read once it comes into sight.
@MainActor
struct VideoThumbnail: View {
    private struct Place: Equatable {
        let url: URL
        let second: Double
    }

    private let place: Place
    @State private var picture: VideoThumbnails.Picture?

    /// `second`: from the start of the movie.
    init(url: URL, second: Double) { place = Place(url: url, second: second) }

    var body: some View {
        Color.black
            .overlay { if let picture { Image(decorative: picture.image, scale: 1).resizable().aspectRatio(contentMode: .fill) } }
            .clipped()
            .task(id: place) {
                let loaded = await VideoThumbnails.shared.picture(of: place.url, at: place.second)
                if !Task.isCancelled { picture = loaded }
            }
            .accessibilityHidden(true)
    }
}

/// The one place that reads small pictures out of videos. They are kept until the phone needs the memory.
actor VideoThumbnails {
    struct Picture: @unchecked Sendable { let image: CGImage }

    static let shared = VideoThumbnails()
    /// Pixels: sharp across half a phone.
    private static let largest = CGSize(width: 640, height: 640)
    private let kept = NSCache<NSString, CGImage>()

    /// `nil` when the video cannot be read there.
    func picture(of url: URL, at second: Double) async -> Picture? {
        let key = "\(url.path) \(second)" as NSString
        if let image = kept.object(forKey: key) { return Picture(image: image) }
        let generator = AVAssetImageGenerator(asset: AVURLAsset(url: url))
        generator.appliesPreferredTrackTransform = true
        generator.maximumSize = Self.largest
        let slack = CMTime(seconds: 0.1, preferredTimescale: 600)
        generator.requestedTimeToleranceBefore = slack
        generator.requestedTimeToleranceAfter = slack
        guard let image = try? await generator.image(at: CMTime(seconds: max(0, second), preferredTimescale: 600)).image else { return nil }
        kept.setObject(image, forKey: key)
        return Picture(image: image)
    }
}
