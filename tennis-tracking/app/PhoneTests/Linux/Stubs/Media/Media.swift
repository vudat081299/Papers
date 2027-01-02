import CoreImage
import Foundation
import TennisCore

/// Stand-ins for the files that read video, sound and models, so the pipeline runs on made-up sessions.
enum FakeMedia {
    /// Boxes of the people in the picture at one movie time.
    nonisolated(unsafe) static var people: (Double) -> [CGRect] = { _ in [] }
    /// Whether a person, given as a box, is noticed in one region of the picture at one movie time.
    nonisolated(unsafe) static var isFound: (Double, CGRect, CGRect) -> Bool = { _, _, _ in true }
    nonisolated(unsafe) static var sounds = AudioTrackReader.Sounds()
    /// Real length of the video; frames after it, and those in `isBroken`, cannot be decoded.
    nonisolated(unsafe) static var duration = Double.infinity
    nonisolated(unsafe) static var isBroken: (Double) -> Bool = { _ in false }

    /// Which model the app carries under each name; none unless a test puts one there.
    nonisolated(unsafe) static var models: [String: any StrokeClassifying] = [:]

    /// How often the sound of a film was read.
    nonisolated(unsafe) static var timesHeard = 0
    /// Why it cannot be read.
    nonisolated(unsafe) static var soundError: Error?

    /// What a film was coded with, and what goes wrong while films are copied.
    nonisolated(unsafe) static var format: (URL) -> String = { _ in "hevc" }
    nonisolated(unsafe) static var copyError: Error?

    static func reset() {
        format = { _ in "hevc" }
        copyError = nil
        timesHeard = 0
        soundError = nil
        models = [:]
        people = { _ in [] }
        isFound = { _, _, _ in true }
        sounds = .init()
        duration = .infinity
        isBroken = { _ in false }
    }
}

struct VideoFrameReader {
    enum Failure: Error { case noVideo }
    struct Frame { var image: CIImage; var time: Double }

    let duration = FakeMedia.duration

    init(url: URL) async throws {}
    func keyFrame(near time: Double) async throws -> Frame { try frame((time * 2).rounded() / 2) }
    func frames(at times: [Double], _ body: (Frame) throws -> Void) throws {
        for time in times { try body(frame((time * 60).rounded() / 60)) }
    }
    private func frame(_ time: Double) throws -> Frame {
        guard time <= FakeMedia.duration, !FakeMedia.isBroken(time) else { throw Failure.noVideo }
        return Frame(image: CIImage(extent: CGRect(x: 0, y: 0, width: 1920, height: 1080), time: time), time: time)
    }
}

/// Finds whoever is at least half inside a region, cut off at its edge as by Vision.
struct PersonDetector {
    func detect(in image: CIImage, regions: [CGRect]) throws -> [CGRect] {
        PersonBoxes.people(in: image.extent.size, regions: regions) { region in
            FakeMedia.people(image.time).filter { FakeMedia.isFound(image.time, $0, region) }.compactMap { person in
                let part = person.intersection(region)
                return !part.isNull && part.width * part.height >= 0.5 * person.width * person.height ? part : nil
            }
        }
    }
}

struct AudioTrackReader {
    struct Sounds: Sendable { var claps: [[Double]] = []; var hits: [Double] = [] }
    static func sounds(in url: URL, startTime: Double, holes: [ClosedRange<Double>] = [], progress: (Double) -> Void) async throws -> Sounds {
        FakeMedia.timesHeard += 1
        if let error = FakeMedia.soundError { throw error }
        return FakeMedia.sounds
    }
}

enum CoreMLClassifier { static func bundled(_ name: String) async throws -> any StrokeClassifying { FakeMedia.models[name] ?? NoClassifier() } }

enum MovieRecorder {
    /// A made-up film holds its length as text.
    @Sendable static func playableSeconds(_ film: URL) async throws -> Double {
        guard let seconds = Double(try String(contentsOf: film, encoding: .utf8)) else { throw CocoaError(.fileReadCorruptFile) }
        return seconds
    }
}

/// Made-up films with the same words fit together.
enum FilmFormat { static func of(_ url: URL) async -> String? { (try? await MovieRecorder.playableSeconds(url)).map { _ in FakeMedia.format(url) } } }

struct FilmCopy: Sendable {
    enum Failure: Error { case unreadable, timesDoNotFit, noRoom, stuck }
    let folder: URL
    var parts = [1]
    var keep: [ClosedRange<Double>]?

    /// The new film holds the lengths of the old ones one after the other.
    func make(in place: ShortFilm, progress: @Sendable (Double) -> Void) async throws {
        progress(0.5)
        if let error = FakeMedia.copyError { throw error }
        let times = parts.flatMap { VideoParts.times($0, in: folder) }.filter { time in keep.map { $0.contains { $0.contains(time) } } ?? true }
        var seconds = 0.0
        for part in parts { seconds += try await MovieRecorder.playableSeconds(VideoParts.video(part, in: folder)) }
        try Data("\(seconds)".utf8).write(to: place.video)
        try FrameTimes.encode(times).write(to: place.frames)
    }
}

@MainActor enum ScreenAwake { static func set(_ reason: String, _ active: Bool) {} }

@MainActor
final class BackgroundTime {
    init(_ name: String, onExpiry: @escaping @MainActor () -> Void = {}) {}
    func end() {}
}

extension ProcessInfo {
    enum ThermalState: Int { case nominal, fair, serious, critical }
    var thermalState: ThermalState { .nominal }
}

extension BodySource { static let health = BodySource() }

/// Stands in for the one that needs HealthKit.
@MainActor
final class WatchLauncher {
    let isRefused = false
    func ask() async {}
    func launch() async -> String? { nil }
}

struct VideoStill: Sendable {
    struct Picture: Sendable { let width = 1920, height = 1080 }
    let image = Picture()
    let time: Double

    static func load(_ url: URL, at host: Double, frames: [Double]) async throws -> VideoStill { VideoStill(time: host) }
    func people() async -> [CGRect] { FakeMedia.people(time) }
}
