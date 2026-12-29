import AVFoundation
import TennisCore
import XCTest
@testable import TennisTracking

/// The recorder that leaves out the rests, with made-up pictures and sound but the real encoder, writer and reader. Needs a simulator or an iPhone,
/// so the tests on Linux do not have it.
final class PlayRecorderTests: XCTestCase {
    private static let start = 5_000.0
    private static let seconds = 100
    /// Fewer pictures than the camera makes: a simulator compresses slowly.
    private static let picturesPerSecond = 10
    private static let knocks = [80.0, 81.5]

    private let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
    private let queue = DispatchQueue(label: "test.capture")

    override func setUpWithError() throws { try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true) }
    override func tearDown() { try? FileManager.default.removeItem(at: folder) }

    func testRestsAreLeftOutAndTimesStayTrue() async throws {
        try await film(with: try makeRecorder(), seconds: Self.seconds)
        let frames = try times()
        try await checkPictures(frames)
        let seconds = frames.map { $0 - Self.start }
        XCTAssertEqual(Double(seconds.filter { $0 < 60 }.count), 60 * Double(Self.picturesPerSecond), accuracy: 2, "the first minute is whole")
        XCTAssertFalse(seconds.contains { $0 > 61 && $0 < 76 }, "a rest was stored")
        XCTAssertFalse(seconds.contains { $0 > 85.5 && $0 < 90 }, "a rest was stored")
        XCTAssertEqual(Double(seconds.filter { $0 >= 77.1 && $0 <= 84.4 }.count), 7.3 * Double(Self.picturesPerSecond), accuracy: 2, "the play is not whole")
        try await checkSound(frames)

        // The same film again, now with most of its first minute taken out.
        let device = DeviceInfo.iPhone(id: "x", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: 48_000)
        let keep = [Self.start...Self.start + 10, Self.start + 77...Self.start + 84.5]
        let record = FilmRecord(device: device, keeps: .plays, fromT: Self.start, toT: Self.start + Double(Self.seconds))
        try await RestRemover(folder: folder, keep: keep, film: record).makeShortFilm { _ in }
        XCTAssertTrue(try ShortFilm(session: folder).install())
        let short = try times()
        try await checkPictures(short)
        XCTAssertLessThan(short.count, frames.count / 3)
        XCTAssertTrue(Set(short).isSubset(of: Set(frames)), "a picture changed its time")
        XCTAssertFalse(short.contains { $0 > Self.start + 11 && $0 < Self.start + 76 })
        try await checkSound(short)
    }

    /// A phone call stops the camera for a while.
    func testAfterABreakTheSoundStaysWithThePictures() async throws {
        guard let recorder = try? MovieRecorder(folder: folder) else { throw XCTSkip("this machine has no encoder") }
        try await film(with: recorder, seconds: 100, without: 5...78)
        let frames = try times()
        XCTAssertFalse(frames.contains { $0 > Self.start + 5.1 && $0 < Self.start + 77.9 })
        try await checkPictures(frames)
        try await checkSound(frames)
    }

    // MARK: Filming

    private func film(with recorder: FilmWriter, seconds: Int, without rest: ClosedRange<Double>? = nil) async throws {
        let (pictures, sound) = (try Pictures(), try Sound(knocks: Self.knocks))
        var nextSound = 0
        for index in 0..<seconds * Self.picturesPerSecond {
            let time = Double(index) / Double(Self.picturesPerSecond)
            while sound.time(nextSound) < time {
                defer { nextSound += 1 }
                if let rest, rest.contains(sound.time(nextSound)) { continue }
                let sample = try sound.sample(nextSound, at: Self.start + sound.time(nextSound))
                try queue.sync { try recorder.append(audio: sample) }
            }
            if let rest, rest.contains(time) { continue }
            let picture = try pictures.sample(index, at: Self.start + time)
            // The recorder refuses a picture while the encoder is busy. A camera would lose it; here it can wait.
            var isTaken = false
            while !isTaken {
                isTaken = try queue.sync {
                    let before = recorder.taken
                    try recorder.append(video: picture)
                    return recorder.taken > before
                }
                if !isTaken { usleep(10_000) }
            }
        }
        try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, Error>) in
            queue.async { recorder.finish { error in if let error { done.resume(throwing: error) } else { done.resume() } } }
        }
    }

    private func makeRecorder() throws -> PlayRecorder {
        for codec in [kCMVideoCodecType_HEVC, kCMVideoCodecType_H264] {
            if let recorder = try? PlayRecorder(folder: folder, queue: queue, watcher: nil, codec: codec) { return recorder }
            // What a recorder leaves when it cannot start.
            for part in VideoParts.existing(in: folder) { try? FileManager.default.removeItem(at: VideoParts.frames(part, in: folder)) }
        }
        throw XCTSkip("this machine has no encoder")
    }

    // MARK: Reading back

    private func times() throws -> [Double] { try FrameTimes.decode(Data(contentsOf: VideoParts.frames(1, in: folder))) }

    private func checkPictures(_ frames: [Double]) async throws {
        let asset = AVURLAsset(url: VideoParts.video(1, in: folder))
        let track = try await asset.loadTracks(withMediaType: .video).first
        let reader = try AVAssetReader(asset: asset)
        // Uncompressed, so that every picture is really decoded.
        let output = AVAssetReaderTrackOutput(track: try XCTUnwrap(track), outputSettings: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
        ])
        reader.add(output)
        XCTAssertTrue(reader.startReading())
        var read: [Double] = []
        while let sample = output.copyNextSampleBuffer() {
            if CMSampleBufferGetImageBuffer(sample) != nil { read.append(CMSampleBufferGetPresentationTimeStamp(sample).seconds) }
        }
        XCTAssertEqual(reader.status, .completed)
        XCTAssertEqual(read.count, frames.count, "\(String(describing: reader.error))")
        let first = try XCTUnwrap(frames.first)
        let moved = zip(read, frames).filter { abs($0 - ($1 - first)) > 0.005 }
        XCTAssertTrue(moved.isEmpty, "\(moved.count) pictures moved, first \(moved.first.map { "\($0) for \($1 - first)" } ?? "")")
    }

    /// The knocks are heard at the same place on the clock of the pictures.
    private func checkSound(_ frames: [Double]) async throws {
        let first = try XCTUnwrap(frames.first)
        let holes = FilmSpans(frames: frames).holes.map { $0.lowerBound - first ... $0.upperBound - first }
        let hits = try await AudioTrackReader.sounds(in: VideoParts.video(1, in: folder), startTime: first, holes: holes) { _ in }.hits
        let track = try await AVURLAsset(url: VideoParts.video(1, in: folder)).loadTracks(withMediaType: .audio).first
        let lies = try await track?.load(.segments).map {
            "\($0.isEmpty ? "nothing" : "sound") \($0.timeMapping.target.start.seconds)…\($0.timeMapping.target.end.seconds) from \($0.timeMapping.source.start.seconds)"
        }
        for knock in Self.knocks {
            let nearest = hits.map { abs($0 - Self.start - knock) }.min() ?? .infinity
            XCTAssertLessThan(nearest, 0.05, "the knock at \(knock) s moved; heard \(hits.map { $0 - Self.start }), film from \(first - Self.start), holes \(holes), track \(lies ?? [])")
        }
    }
}

/// Grey pictures with a bar that moves.
private struct Pictures {
    private let pool: CVPixelBufferPool

    init() throws {
        var made: CVPixelBufferPool?
        let settings: [CFString: Any] = [
            kCVPixelBufferPixelFormatTypeKey: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange, kCVPixelBufferWidthKey: FilmSettings.width,
            kCVPixelBufferHeightKey: FilmSettings.height, kCVPixelBufferIOSurfacePropertiesKey: [CFString: Any](),
        ]
        CVPixelBufferPoolCreate(nil, nil, settings as CFDictionary, &made)
        pool = try XCTUnwrap(made)
    }

    func sample(_ index: Int, at time: Double) throws -> CMSampleBuffer {
        var made: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made)
        let pixels = try XCTUnwrap(made)
        CVPixelBufferLockBaseAddress(pixels, [])
        for plane in 0..<2 {
            guard let base = CVPixelBufferGetBaseAddressOfPlane(pixels, plane) else { continue }
            let (row, height) = (CVPixelBufferGetBytesPerRowOfPlane(pixels, plane), CVPixelBufferGetHeightOfPlane(pixels, plane))
            memset(base, plane == 0 ? 90 : 128, row * height)
            if plane == 0 { memset(base + row * (index * 8 % (height - 16)), 220, row * 16) }
        }
        CVPixelBufferUnlockBaseAddress(pixels, [])
        var format: CMVideoFormatDescription?
        CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: pixels, formatDescriptionOut: &format)
        var timing = CMSampleTimingInfo(duration: .invalid, presentationTimeStamp: CMTime(seconds: time, preferredTimescale: 1_000_000_000), decodeTimeStamp: .invalid)
        var sample: CMSampleBuffer?
        CMSampleBufferCreateReadyWithImageBuffer(allocator: nil, imageBuffer: pixels, formatDescription: try XCTUnwrap(format), sampleTiming: &timing, sampleBufferOut: &sample)
        return try XCTUnwrap(sample)
    }
}

/// Quiet noise with a sharp knock now and then, as the microphone delivers it.
private struct Sound {
    private static let rate = 48_000.0
    private static let count = 1_024
    private let format: CMFormatDescription
    private let knocks: [Double]

    init(knocks: [Double]) throws {
        self.knocks = knocks
        var sound = AudioStreamBasicDescription(mSampleRate: Self.rate, mFormatID: kAudioFormatLinearPCM,
                                                mFormatFlags: kAudioFormatFlagIsSignedInteger | kAudioFormatFlagIsPacked, mBytesPerPacket: 2, mFramesPerPacket: 1,
                                                mBytesPerFrame: 2, mChannelsPerFrame: 1, mBitsPerChannel: 16, mReserved: 0)
        var made: CMAudioFormatDescription?
        CMAudioFormatDescriptionCreate(allocator: nil, asbd: &sound, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil, formatDescriptionOut: &made)
        format = try XCTUnwrap(made)
    }

    /// Of the first sample of a buffer.
    func time(_ index: Int) -> Double { Double(index * Self.count) / Self.rate }

    func sample(_ index: Int, at time: Double) throws -> CMSampleBuffer {
        var bytes: [UInt8] = []
        for position in 0..<Self.count {
            let now = self.time(index) + Double(position) / Self.rate
            var value = Double.random(in: -0.004...0.004)
            for knock in knocks where now >= knock && now < knock + 0.05 { value += 0.7 * exp(-(now - knock) * 80) * sin((now - knock) * 2 * .pi * 3_000) }
            withUnsafeBytes(of: Int16(max(-1, min(1, value)) * 32_000).littleEndian) { bytes.append(contentsOf: $0) }
        }
        return try XCTUnwrap(SoundPiece.make(bytes, count: Self.count, format: format, at: CMTime(seconds: time, preferredTimescale: 1_000_000_000)))
    }
}
