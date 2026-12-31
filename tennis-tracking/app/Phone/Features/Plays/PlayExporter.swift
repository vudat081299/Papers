@preconcurrency import AVFoundation
import CoreImage
import UIKit

/// Makes a video of its own out of parts of a film. The film stays as it is.
struct PlayExporter: Sendable {
    enum Failure: Error { case unreadable, refused }

    let export: PlayExport
    let source: URL
    /// Drawn into the picture. Without it nothing is compressed again, so it is fast and loses nothing.
    let printsTime: Bool

    func write(into folder: URL, progress: @escaping @Sendable (Double) -> Void) async throws -> URL {
        let composition = try await join()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let url = folder.appendingPathComponent(export.fileName)
        try? FileManager.default.removeItem(at: url)
        guard let session = AVAssetExportSession(asset: composition, presetName: printsTime ? AVAssetExportPresetHighestQuality : AVAssetExportPresetPassthrough)
        else { throw Failure.refused }
        session.outputURL = url
        session.outputFileType = .mov
        if printsTime { session.videoComposition = stamped(composition) }
        try await run(session, progress)
        return url
    }

    private func join() async throws -> AVMutableComposition {
        let film = AVURLAsset(url: source, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
        let composition = AVMutableComposition()
        guard let video = try await film.loadTracks(withMediaType: .video).first,
              let pictures = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw Failure.unreadable }
        // A film without sound is still a film.
        let audio = try await film.loadTracks(withMediaType: .audio).first
        let sound = audio.flatMap { _ in composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) }
        var end = CMTime.zero
        for piece in export.pieces {
            let range = CMTimeRange(start: CMTime(seconds: piece.range.lowerBound, preferredTimescale: 90_000),
                                    end: CMTime(seconds: piece.range.upperBound, preferredTimescale: 90_000))
            try pictures.insertTimeRange(range, of: video, at: end)
            if let audio, let sound { try sound.insertTimeRange(range, of: audio, at: end) }
            end = CMTimeAdd(end, range.duration)
        }
        return composition
    }

    private func stamped(_ composition: AVMutableComposition) -> AVMutableVideoComposition {
        let (export, stamps) = (export, TimeStamps())
        let video = AVMutableVideoComposition(asset: composition) { request in
            let label = export.label(at: request.compositionTime.seconds)
            request.finish(with: stamps.picture(of: label, on: request.sourceImage), context: nil)
        }
        // Otherwise it is the average of the film, too long where a film with thin rests has all its pictures.
        video.frameDuration = CMTime(seconds: export.timeline.frameSeconds, preferredTimescale: 90_000)
        return video
    }

    private func run(_ session: AVAssetExportSession, _ progress: @escaping @Sendable (Double) -> Void) async throws {
        let work = Work(session: session)
        let watch = Task {
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(0.25))
                progress(Double(work.session.progress))
            }
        }
        defer { watch.cancel() }
        await withTaskCancellationHandler {
            await withCheckedContinuation { continuation in work.session.exportAsynchronously { continuation.resume() } }
        } onCancel: {
            work.session.cancelExport()
        }
        try Task.checkCancellation()
        guard session.status == .completed else { throw session.error ?? Failure.refused }
    }

    /// The session may be cancelled and asked for its progress from anywhere.
    private struct Work: @unchecked Sendable { let session: AVAssetExportSession }
}

/// The time as a small picture, drawn once for every second. The pictures of a video are worked on several at a time.
private final class TimeStamps: @unchecked Sendable {
    private let lock = NSLock()
    private var last: (label: String, picture: CIImage)?

    func picture(of label: String, on frame: CIImage) -> CIImage {
        guard let stamp = stamp(label) else { return frame }
        let margin: CGFloat = 32
        return stamp.transformed(by: CGAffineTransform(translationX: frame.extent.minX + margin, y: frame.extent.minY + margin)).composited(over: frame)
    }

    private func stamp(_ label: String) -> CIImage? {
        lock.withLock {
            if let last, last.label == label { return last.picture }
            guard let picture = Self.draw(label) else { return nil }
            last = (label, picture)
            return picture
        }
    }

    private static func draw(_ label: String) -> CIImage? {
        let text = NSAttributedString(string: label, attributes: [.font: UIFont.monospacedDigitSystemFont(ofSize: 40, weight: .semibold),
                                                                  .foregroundColor: UIColor.white])
        let (size, padding) = (text.size(), CGSize(width: 20, height: 10))
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = false
        let box = CGRect(x: 0, y: 0, width: size.width.rounded(.up) + 2 * padding.width, height: size.height.rounded(.up) + 2 * padding.height)
        let image = UIGraphicsImageRenderer(size: box.size, format: format).image { _ in
            UIColor.black.withAlphaComponent(0.6).setFill()
            UIBezierPath(roundedRect: box, cornerRadius: 12).fill()
            text.draw(at: CGPoint(x: padding.width, y: padding.height))
        }
        return image.cgImage.map { CIImage(cgImage: $0) }
    }
}
