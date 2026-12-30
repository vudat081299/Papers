import AVFoundation
import TennisCore
import XCTest
@testable import TennisTracking

/// The recorder that thins out the rests, with made-up pictures and sound but the real encoder, writer and reader. Needs a simulator or an iPhone,
/// so the tests on Linux do not have it.
final class PlayRecorderTests: XCTestCase {
    private static let start = 5_000.0
    private static let seconds = 140
    /// Fewer pictures than the camera makes: a simulator compresses slowly.
    private static let picturesPerSecond = 10
    private static let knocks = [80.0, 81.5]

    private let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
    private let queue = DispatchQueue(label: "test.capture")

    override func setUpWithError() throws { try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true) }
    override func tearDown() { try? FileManager.default.removeItem(at: folder) }

    func testRestsAreThinnedAndTimesStayTrue() async throws {
        try await film(with: try makeRecorder(), seconds: Self.seconds)
        let frames = try times()
        try await checkPictures(frames)
        let seconds = frames.map { $0 - Self.start }
        XCTAssertEqual(Double(seconds.filter { $0 < 60 }.count), 60 * Double(Self.picturesPerSecond), accuracy: 2, "the first minute is whole")
        for rest in [61.0..<76, 86..<119] {
            XCTAssertEqual(Double(seconds.filter(rest.contains).count), 2 * (rest.upperBound - rest.lowerBound), accuracy: 3, "two pictures a second")
        }
        XCTAssertEqual(Double(seconds.filter { $0 >= 77.1 && $0 <= 84.4 }.count), 7.3 * Double(Self.picturesPerSecond), accuracy: 2, "the play is not whole")
        try await checkSound(frames, keeps: .thinned)
        let reader = try await VideoFrameReader(url: VideoParts.video(1, in: folder))
        let rest = try await reader.keyFrame(near: 100.3)
        XCTAssertEqual(rest.time, 100.3, accuracy: 0.6)

        // The same film again, now without its rests and most of its first minute.
        let device = DeviceInfo.iPhone(id: "x", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: 48_000)
        let keep = [Self.start...Self.start + 10, Self.start + 77...Self.start + 84.5]
        let record = FilmRecord(device: device, keeps: .plays, fromT: Self.start, toT: Self.start + Double(Self.seconds))
        try await RestRemover(folder: folder, keep: keep, film: record).makeShortFilm { _ in }
        let place = ShortFilm(session: folder)
        XCTAssertEqual(place.deletes, [])
        try place.moveIntoPlace()
        try place.finish()
        let short = try times()
        try await checkPictures(short)
        XCTAssertLessThan(short.count, frames.count / 3)
        XCTAssertTrue(Set(short).isSubset(of: Set(frames)), "a picture changed its time")
        XCTAssertFalse(short.contains { $0 > Self.start + 11 && $0 < Self.start + 76 })
        try await checkSound(short)
    }

    /// A phone call stops the camera for a while.
    func testAfterABreakTheSoundStaysWithThePictures() async throws {
        guard let recorder = try? MovieRecorder(folder: folder, framesPerSecond: 60) else { throw XCTSkip("this machine has no encoder") }
        try await film(with: recorder, seconds: 100, without: 5...78)
        let frames = try times()
        XCTAssertFalse(frames.contains { $0 > Self.start + 5.1 && $0 < Self.start + 77.9 })
        try await checkPictures(frames)
        try await checkSound(frames)
    }

    /// A break in the camera's work gives a second file; the analysis makes one film of both, with the break as a hole in its times.
    func testTwoPartsBecomeOneFilm() async throws {
        for (seconds, rest) in [(30, 25.0...30), (100, 0.0...70)] {
            guard let recorder = try? MovieRecorder(folder: folder, framesPerSecond: 60) else { throw XCTSkip("this machine has no encoder") }
            try await film(with: recorder, seconds: seconds, without: rest)
        }
        XCTAssertEqual(VideoParts.films(in: folder), [1, 2])
        let both = [1, 2].flatMap { VideoParts.times($0, in: folder) }
        let plan = try await FilmJoiner(folder: folder).join { _ in }
        XCTAssertEqual(plan, .join(order: [1, 2], deletes: [2]))
        let place = ShortFilm(session: folder)
        XCTAssertEqual(place.deletes, [2])
        XCTAssertEqual(VideoParts.films(in: folder), [1, 2], "the parts stay until the new film is in place")
        try place.moveIntoPlace()
        try VideoParts.remove(2, in: folder)
        try place.finish()
        let frames = try times()
        XCTAssertEqual(frames, both)
        try await checkPictures(frames)
        try await checkSound(frames)
    }

    /// Two plays become one video: pictures and sound follow each other without the rest between them, with and without the time on them.
    func testAnExportedVideoShowsAndSoundsLikeItsPlays() async throws {
        guard let recorder = try? MovieRecorder(folder: folder, framesPerSecond: 60) else { throw XCTSkip("this machine has no encoder") }
        try await film(with: recorder, seconds: 100, without: 12...76)
        let frames = try times()
        // Not at key frames, as in life.
        let plays = [3.0...9.3, 78.2...84.7]
        var bundle = SessionBundle(info: SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right))
        bundle.frames = frames
        bundle.plays = PlayFile(hits: [], plays: plays.map {
            PlayRecord(startT: Self.start + $0.lowerBound, endT: Self.start + $0.upperBound, hits: 2, strokes: 0, sure: true)
        })
        let export = PlayExport.all(of: try XCTUnwrap(PlayTimeline(bundle)))
        XCTAssertEqual(export.seconds, 12.8, accuracy: 0.01)
        for printsTime in [false, true] {
            let exporter = PlayExporter(export: export, source: VideoParts.video(1, in: folder), printsTime: printsTime)
            let url = try await exporter.write(into: folder.appendingPathComponent("export-\(printsTime)")) { _ in }
            let length = try await AVURLAsset(url: url).load(.duration).seconds
            XCTAssertEqual(length, 12.8, accuracy: 0.15)
            let hits = try await AudioTrackReader.sounds(in: url, startTime: 0) { _ in }.hits
            for knock in [8.1, 9.6] {
                XCTAssertTrue(hits.contains { abs($0 - knock) < 0.05 }, "the knock at \(knock) s moved; heard \(hits), prints \(printsTime)")
            }
            let looks = try await Pictures.read(url)
            XCTAssertGreaterThan(looks.count, 115)
            let wrong = looks.filter { look in
                let host = look.time < 6.3 ? 3 + look.time : 78.2 + look.time - 6.3
                return abs(look.bar - Pictures.bar(Int((host * Double(Self.picturesPerSecond)).rounded()))) > 18
            }
            XCTAssertLessThanOrEqual(wrong.count, 2, "\(wrong.prefix(5)), prints \(printsTime)")
            XCTAssertEqual(looks.first?.hasLabel, printsTime)
        }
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
            tell(recorder, at: time)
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

    /// In place of `CourtSenses`: every knock and all that was heard, a second later.
    private func tell(_ recorder: FilmWriter, at time: Double) {
        guard time > 1 else { return }
        queue.sync {
            for knock in Self.knocks where abs(time - 1 - knock) < 0.05 {
                recorder.take(.sound(CourtSound(.init(t: Self.start + knock, loudness: -10), confidence: 0.9, CaptureOptions())))
            }
            recorder.take(.heard(Self.start...Self.start + time - 1))
        }
    }

    private func makeRecorder() throws -> PlayRecorder {
        var options = CaptureOptions()
        // Nobody waits for a Watch, so that a short film is enough.
        (options.saves, options.usesWatch, options.marginS, options.playEndS) = (true, false, 3, 3)
        for codec in [kCMVideoCodecType_HEVC, kCMVideoCodecType_H264] {
            if let recorder = try? PlayRecorder(folder: folder, options: options, queue: queue, codec: codec) { return recorder }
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
    private func checkSound(_ frames: [Double], keeps: FilmRecord.Keeps = .plays) async throws {
        let first = try XCTUnwrap(frames.first)
        let holes = FilmSpans(frames: frames, keeps: keeps).holes.map { $0.lowerBound - first ... $0.upperBound - first }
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

    /// The row where the bar of a picture begins.
    static func bar(_ index: Int) -> Int { index * 8 % (FilmSettings.height - 16) }

    /// What a film shows, picture by picture. `hasLabel`: something bright is written at the bottom left.
    static func read(_ url: URL) async throws -> [(time: Double, bar: Int, hasLabel: Bool)] {
        let asset = AVURLAsset(url: url)
        let track = try await asset.loadTracks(withMediaType: .video).first
        let reader = try AVAssetReader(asset: asset)
        let output = AVAssetReaderTrackOutput(track: try XCTUnwrap(track), outputSettings: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
        ])
        reader.add(output)
        XCTAssertTrue(reader.startReading())
        var looks: [(Double, Int, Bool)] = []
        while let sample = output.copyNextSampleBuffer() {
            guard let pixels = CMSampleBufferGetImageBuffer(sample) else { continue }
            CVPixelBufferLockBaseAddress(pixels, .readOnly)
            defer { CVPixelBufferUnlockBaseAddress(pixels, .readOnly) }
            guard let base = CVPixelBufferGetBaseAddressOfPlane(pixels, 0)?.assumingMemoryBound(to: UInt8.self) else { continue }
            let (row, height) = (CVPixelBufferGetBytesPerRowOfPlane(pixels, 0), CVPixelBufferGetHeightOfPlane(pixels, 0))
            // Far from the label.
            let bar = (0..<height).first { base[$0 * row + 1_500] > 160 } ?? -100
            let label = (height - 90..<height - 30).contains { y in (40..<300).contains { base[y * row + $0] > 200 } }
            looks.append((CMSampleBufferGetPresentationTimeStamp(sample).seconds, bar, label))
        }
        XCTAssertEqual(reader.status, .completed)
        return looks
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
            if plane == 0 { memset(base + row * Self.bar(index), 220, row * 16) }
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
