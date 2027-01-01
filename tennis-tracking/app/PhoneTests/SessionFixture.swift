import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// A made-up session: Watch clock from 5000 s, video clock from 90000 s, 160 s long, a stroke every five seconds
/// except where the players clap (3, 70 and 150 s). The heart goes from 100 to 139 beats a minute.
struct SessionFixture {
    static let videoStart = 90_000.0
    static let strokeTimes = stride(from: 10.0, to: 145, by: 5).filter { abs($0 - 70) > 3 }

    /// Strokes with the uneven rhythm of play; the even ones above fit a clock that is five seconds off nearly as well.
    static let rallies: [Double] = (0..<30).map { (index: Int) -> Double in
        let wobble = Double(index * index * 37 % 101) * 0.028
        return 10 + Double(index) * 4.4 + wobble
    }

    let repository: SessionRepository
    let inbox: TransferInbox
    let events = EventLog()
    let id = SessionInfo.newID()
    private(set) var manifest: MotionManifest
    private let watchFolder: URL

    final class EventLog: @unchecked Sendable {
        private let lock = NSLock()
        private var stored: [TransferEvent] = []
        func add(_ event: TransferEvent) { lock.withLock { stored.append(event) } }
        var all: [TransferEvent] { lock.withLock { stored } }
        var acks: [SyncAck] { all.compactMap { if case .complete(let ack) = $0 { return ack } else { return nil } } }
    }

    static func temporary() -> URL { FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }

    /// Free space of the made-up phone; a test can take it away.
    final class Disk: @unchecked Sendable { var freeBytes: Int64? = 10_000_000_000 }
    let disk = Disk()

    /// Who the made-up phone says plays.
    final class Settings: @unchecked Sendable { var info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right) }
    let settings = Settings()

    init(claps: Bool = true, strokes: [Double] = strokeTimes) throws {
        let repository = SessionRepository(sessions: Self.temporary(), work: Self.temporary())
        let (events, disk, settings) = (events, disk, settings)
        self.repository = repository
        inbox = TransferInbox(folder: Self.temporary(), repository: repository, freeBytes: { disk.freeBytes }) { id in
            var info = settings.info
            info.sessionID = id
            return info
        } onEvent: { events.add($0) }

        let clapTimes = [3.0, 3.5, 4.7, 70, 70.5, 71.7, 150, 150.5, 151.7]
        let samples = (0..<16_000).map { index -> MotionSample in
            Self.sample(UInt32(index), at: Double(index) / 100, claps: claps ? clapTimes : [], strokes: strokes)
        }
        watchFolder = Self.temporary()
        let writer = try MotionChunkWriter(directory: watchFolder, sessionID: id, sampleRate: 100,
                                           device: .appleWatch(id: "watch", model: "Watch7,5", os: nil, wrist: .right, readsHeart: true))
        try writer.append(samples)
        for second in stride(from: 0.0, to: 160, by: 5) { writer.addHeart(5000 + second, bpm: 100 + (second / 4).rounded()) }
        manifest = try writer.finish()
    }

    private static func sample(_ seq: UInt32, at t: Double, claps: [Double], strokes: [Double]) -> MotionSample {
        var acc = Vec3.zero
        if claps.contains(where: { abs($0 - t) < 0.004 }) { acc.x = 5 }
        let swing = strokes.map { exp(-pow((t - $0) / 0.05, 2)) }.max() ?? 0
        return MotionSample(t: 5000 + t, seq: seq, acc: acc, gyro: Vec3(x: Float(swing * 15), y: 0, z: 0), gravity: .zero, quat: .zero)
    }

    /// The Watch goes on with the closed session: 30 s more from 170 s on. Nothing is sent yet.
    mutating func goOn(strokes: [Double]) throws {
        let writer = try MotionChunkWriter(resuming: watchFolder, sessionID: id, sampleRate: 100)
        let first = writer.nextSeq
        try writer.append((0..<3000).map { Self.sample(first + UInt32($0), at: 170 + Double($0) / 100, claps: [], strokes: strokes) })
        manifest = try writer.finish()
    }

    /// `session`: what the Watch says about the session along with every file. `through`: the inbox after a restart of the app.
    func send(chunks: [Int]? = nil, manifest sendsManifest: Bool = true, session: SessionInfo? = nil, through restarted: TransferInbox? = nil) async throws {
        for chunk in manifest.chunks where chunks?.contains(chunk.index) ?? true {
            try give(SessionStore.File.chunk(chunk.index), .chunk, index: chunk.index, crc32: chunk.crc32, count: chunk.count, session: session)
        }
        if sendsManifest {
            let data = try Data(contentsOf: watchFolder.appendingPathComponent(SessionStore.File.manifest))
            try give(SessionStore.File.manifest, .manifest, index: manifest.chunks.count, crc32: CRC32.checksum(data), count: manifest.sampleCount, session: session)
        }
        await (restarted ?? inbox).drain()
    }

    private func give(_ name: String, _ kind: TransferMetadata.Kind, index: Int, crc32: UInt32, count: Int, session: SessionInfo?) throws {
        let copy = Self.temporary()
        try FileManager.default.copyItem(at: watchFolder.appendingPathComponent(name), to: copy)
        try inbox.accept(file: copy, metadata: TransferMetadata(kind: kind, sessionID: id, index: index, crc32: crc32, count: count,
                                                               session: session))
    }

    func addVideo(to session: String? = nil, calibrated: Bool = true) async throws {
        let session = session ?? id
        let frames = (0..<9600).map { Self.videoStart + Double($0) / 60 }
        try FrameTimes.encode(frames).write(to: repository.folder(session).appendingPathComponent(SessionStore.File.frames))
        try Data([0]).write(to: repository.videoURL(session))
        if calibrated { try await repository.appendCalibration(Self.calibration(), session: session) }
    }

    /// The view from the recommended place behind the left corner.
    static func camera() -> Homography {
        let image = [(0.2345, 0.8593), (1.1403, 0.6783), (0.2289, 0.4953), (0.5012, 0.4842)].map { Point2(x: $0.0 * 1920, y: $0.1 * 1080) }
        let court = [Point2(x: 0, y: 0), Point2(x: 0, y: Court.width), Point2(x: Court.length, y: 0), Point2(x: Court.length, y: Court.width)]
        return Homography.fit(image: image, court: court)!
    }

    static func calibration() -> CalibrationRecord {
        CalibrationRecord(validFrom: videoStart, imageWidth: 1920, imageHeight: 1080, points: [], homography: camera().m, rmsM: 0)
    }
}

/// With the joiner of the app.
extension AnalysisPipeline {
    init(repository: SessionRepository) {
        self.init(repository: repository) { folder, progress in try await FilmJoiner(folder: folder).join(progress: progress) }
    }
}

extension AnalysisCenter {
    convenience init(repository: SessionRepository) {
        self.init(repository: repository) { folder, progress in try await FilmJoiner(folder: folder).join(progress: progress) }
    }
}
