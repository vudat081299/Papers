import Foundation
import XCTest
@testable import TennisCore

/// What comes beside the samples, and files of devices that measure less than a Watch.
final class VitalsTests: XCTestCase {
    private let id = "11111111-2222-3333-4444-555555555555"
    private var root: URL!
    private var folder: URL { root.appendingPathComponent(id) }
    private var motion: URL { folder.appendingPathComponent("motion") }
    private let watch = DeviceInfo.appleWatch(id: "w", model: "Watch7,5", os: "11.0", wrist: .left, readsHeart: false)

    override func setUpWithError() throws {
        root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    }

    override func tearDownWithError() throws { try? FileManager.default.removeItem(at: root) }

    private func keys<T: Encodable>(_ value: T) throws -> Set<String> {
        Set(try XCTUnwrap(JSONSerialization.jsonObject(with: TennisJSON.encode(value)) as? [String: Any]).keys)
    }

    // MARK: Absent groups

    func testAbsentGroupsLeaveTheFile() throws {
        let sample = MotionSample(t: 1, seq: 4, acc: Vec3(x: 1, y: 2, z: 3), gyro: Vec3(x: 4, y: 5, z: 6), gravity: Vec3(x: 7, y: 8, z: 9), quat: Vec3(x: 0.1, y: 0.2, z: 0.3))
        for raw in UInt16(0)..<16 {
            let absent = MotionGroups(rawValue: raw)
            let file = MotionFile.encode([sample, sample], chunkIndex: 3, absent: absent)
            XCTAssertEqual(file.count, 32 + 2 * (64 - 12 * raw.nonzeroBitCount))
            XCTAssertEqual(try MotionFile.header(of: file).absent, absent)
            XCTAssertEqual(try MotionFile.info(file).bytes, file.count)
            var left = sample
            if absent.contains(.acc) { left.acc = .zero }
            if absent.contains(.gyro) { left.gyro = .zero }
            if absent.contains(.gravity) { left.gravity = .zero }
            if absent.contains(.quat) { left.quat = .zero }
            XCTAssertEqual(try MotionFile.decode(file), [left, left])
        }
        var wrong = MotionFile.encode([sample], chunkIndex: 0)
        wrong[10] = 1
        XCTAssertThrowsError(try MotionFile.decode(wrong), "one group less, but samples of full size")
        wrong[10] = 16
        XCTAssertThrowsError(try MotionFile.decode(wrong), "a group nobody knows")
    }

    func testRecoveryKeepsTheGroupsAbsent() throws {
        let absent: MotionGroups = [.acc, .quat]
        do {
            let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100, absent: absent)
            try writer.append(still(65, from: 0))
        }
        let writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100)
        XCTAssertEqual(writer.absent, absent)
        try writer.append(still(1, from: 70, seq: writer.nextSeq))
        let manifest = try writer.finish()
        XCTAssertEqual(manifest.chunks.map(\.count), [6000, 500, 100])
        for chunk in manifest.chunks {
            let data = try Data(contentsOf: motion.appendingPathComponent(MotionFile.fileName(chunk.index)))
            XCTAssertEqual(try MotionFile.header(of: data).absent, absent)
            XCTAssertEqual(data.count, 32 + chunk.count * 40)
            XCTAssertEqual(try MotionFile.info(data), chunk)
        }
        XCTAssertEqual(try SessionStore(root: root).motion(session: id).count, 6600)
    }

    // MARK: Heart rate, energy, device

    func testAnOldManifestGetsNoNewKeys() throws {
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(1, from: 0))
        XCTAssertEqual(try keys(writer.finish()), ["session_id", "sample_rate", "sample_count", "first_t", "last_t", "gaps", "marks", "chunks"])
    }

    func testVitalsReachTheManifest() throws {
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100, device: watch)
        try writer.append(still(1, from: 0))
        for (t, bpm) in [(0.2, 99.6), (0.1, 150), (0.2, 150), (0.7, 0), (.nan, 90), (0.8, .infinity), (0.9, 104)] { writer.addHeart(t, bpm: bpm) }
        writer.setEnergy(3)
        writer.setEnergy(4.5)
        let manifest = try writer.finish()
        XCTAssertEqual(manifest.heart, [HeartReading(t: 0.2, bpm: 100), HeartReading(t: 0.9, bpm: 104)])
        XCTAssertEqual(manifest.energyKcal, 4.5)
        XCTAssertNil(manifest.distanceM)
        // Reading was allowed after all.
        XCTAssertEqual(manifest.device, watch.adding(.heartRate).adding(.energy))
        XCTAssertEqual(try TennisJSON.decode(MotionManifest.self, from: TennisJSON.encode(manifest)), manifest)
        XCTAssertFalse(FileManager.default.fileExists(atPath: motion.appendingPathComponent("vitals.partial.json").path))
    }

    func testMetresComeWithTheirChannel() throws {
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100, device: watch)
        try writer.append(still(1, from: 0))
        for metres in [.nan, -1, 0, 12.34, 12.34, 101.99] { writer.setDistance(metres) }
        let manifest = try writer.finish()
        XCTAssertEqual(manifest.distanceM, 101.9)
        XCTAssertEqual(manifest.device, watch.adding(.distance))
        XCTAssertEqual(manifest.device?.channel(.distance), DeviceChannel(.distance, unit: "m"))
        XCTAssertTrue(try keys(manifest).contains("distance_m"))
        XCTAssertEqual(try TennisJSON.decode(MotionManifest.self, from: TennisJSON.encode(manifest)), manifest)
    }

    func testTheMetresOfTwoWorkoutsAddUp() throws {
        do {
            let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100, device: watch)
            try writer.append(still(2, from: 0))
            writer.setDistance(300)
        }
        // A crash. The same workout goes on, then a new one counts from zero.
        let writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100, device: watch)
        try writer.append(still(2, from: 10, seq: writer.nextSeq))
        writer.setDistance(320.06)
        writer.setDistance(5)
        writer.setDistance(40)
        XCTAssertEqual(try writer.finish().distanceM, 360)
        // Closed and opened again while the workout still runs: its next number is no new beginning.
        let again = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100, device: watch)
        XCTAssertEqual(again.vitals.device?.measures(.distance), true)
        again.setDistance(360.05)
        XCTAssertEqual(try again.finish().distanceM, 360)
    }

    /// Written by the version before the metres. Losing it would lose the heart rate and the energy of a session that crashed.
    func testAnOldNoteOfTheVitalsIsStillRead() throws {
        do {
            let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100, device: watch)
            try writer.append(still(2, from: 0))
        }
        let old = #"{"heart":[{"t":1,"bpm":90}],"energy_kcal":12,"workout_kcal":5,"earlier_kcal":7}"#
        try Data(old.utf8).write(to: motion.appendingPathComponent("vitals.partial.json"))
        let writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100, device: watch)
        writer.setEnergy(6)
        writer.setDistance(80)
        let manifest = try writer.finish()
        XCTAssertEqual(manifest.heart?.map(\.bpm), [90])
        XCTAssertEqual(manifest.energyKcal, 13)
        XCTAssertEqual(manifest.distanceM, 80)
    }

    func testNoReadingSaysWhetherItWasMeasured() throws {
        for (index, readsHeart) in [true, false].enumerated() {
            let writer = try MotionChunkWriter(directory: folder.appendingPathComponent("\(index)"), sessionID: id, sampleRate: 100,
                                               device: .appleWatch(id: "w", model: nil, os: nil, wrist: .right, readsHeart: readsHeart))
            try writer.append(still(1, from: 0))
            XCTAssertEqual(try writer.finish().heart, readsHeart ? [] : nil)
        }
    }

    func testACrashLosesNoVitals() throws {
        do {
            let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100, device: watch)
            try writer.append(still(2, from: 0))
            writer.addHeart(1, bpm: 90)
            writer.setEnergy(10)
        }
        // The app dies, goes on with a new workout, dies again, and goes on with the workout that still runs.
        do {
            let writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100)
            try writer.append(still(2, from: 10, seq: writer.nextSeq))
            writer.addHeart(11, bpm: 95)
            writer.setEnergy(2)
            writer.setEnergy(5)
        }
        let writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100, device: watch)
        writer.addHeart(21, bpm: 99)
        writer.setEnergy(6)
        let manifest = try writer.finish()
        XCTAssertEqual(manifest.heart?.map(\.bpm), [90, 95, 99])
        XCTAssertEqual(manifest.energyKcal, 16)
        XCTAssertEqual(manifest.device?.measures(.heartRate), true)

        // Stopped, then played again: only the manifest knows the earlier part.
        let again = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100)
        again.setEnergy(1)
        XCTAssertEqual(try again.finish().energyKcal, 17)
    }

    func testARescuedSessionHasItsVitals() throws {
        do {
            let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100, device: watch)
            try writer.append(still(2, from: 0))
            writer.addHeart(1, bpm: 90)
        }
        let manifest = try MotionChunkWriter.recover(directory: folder, sessionID: id, sampleRate: 100)
        XCTAssertEqual(manifest.heart?.map(\.bpm), [90])
        XCTAssertEqual(manifest.device?.id, "w")
        XCTAssertEqual(try MotionChunkWriter.recover(directory: folder, sessionID: id, sampleRate: 100), manifest)
    }

    func testDevicesFollowTheSpec() throws {
        XCTAssertEqual(try keys(watch), ["id", "kind", "maker", "model", "os", "placement", "axes", "note", "channels"])
        XCTAssertEqual(watch.placement, .leftWrist)
        XCTAssertNil(try XCTUnwrap(watch.channel(.acceleration)).limit, "Apple does not say")
        XCTAssertEqual(watch.channel(.rotation)?.limit, 2000)
        let camera = DeviceInfo.iPhone(id: "p", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: nil)
        XCTAssertNil(camera.axes)
        XCTAssertFalse(camera.measures(.audio))
        let strange = #"{"id":"x","kind":"drone","placement":"cap","axes":"polar","channels":[{"name":"smell","unit":"?"}]}"#
        let device = try TennisJSON.decode(DeviceInfo.self, from: Data(strange.utf8))
        XCTAssertEqual([device.kind.rawValue, device.placement.rawValue, device.axes?.rawValue], ["other", "other", "unknown"])
        XCTAssertEqual(device.channels.map(\.name), ["smell"])
        XCTAssertEqual(try keys(FilmRecord(device: camera, keeps: .all, fromT: 0, toT: 1)), ["device", "keeps", "from_t", "to_t"])
        XCTAssertEqual(try keys(PlayFile(hits: [], plays: [])), ["config", "hits", "plays"])
        XCTAssertEqual(try keys(CurveFile(curves: [])), ["from_s", "step_s", "wrist_from_s", "wrist_step_s", "wrist_hold_s", "curves"])
    }

    // MARK: Capabilities

    private func manifest(_ device: DeviceInfo?, samples: Int = 100, rate: Double = 100, heart: [HeartReading]? = nil) -> MotionManifest {
        MotionManifest(sessionID: id, sampleRate: rate, sampleCount: samples, firstT: 0, lastT: 1, gaps: [], marks: [], chunks: [], device: device, heart: heart)
    }

    private func states(_ motion: MotionManifest?, _ film: FilmRecord? = nil, hasVideo: Bool = true) -> [Capability: Capabilities.State] {
        let found = Capabilities(motion: motion, film: film, hasVideo: hasVideo)
        return Dictionary(uniqueKeysWithValues: Capability.allCases.map { ($0, found.state($0)) })
    }

    func testCapabilities() {
        XCTAssertEqual(states(manifest(nil)), [.strokes: .available, .kinds: .available, .swingSpeed: .available, .places: .available, .plays: .available, .heart: .notMeasured],
                       "an older recording")
        XCTAssertEqual(states(manifest(watch.adding(.heartRate), samples: 0, heart: [])),
                       [.strokes: .lost, .kinds: .lost, .swingSpeed: .lost, .places: .available, .plays: .available, .heart: .lost])
        XCTAssertEqual(states(manifest(watch, heart: [HeartReading(t: 0, bpm: 90)]))[.heart], .available)

        var handle = watch
        handle.axes = .unknown
        XCTAssertEqual(states(manifest(handle))[.kinds], .notMeasured)
        XCTAssertEqual(states(manifest(handle))[.strokes], .available)
        handle = watch
        handle.channels = [DeviceChannel(.rotation, unit: "°/s"), DeviceChannel(.acceleration, unit: "g"), DeviceChannel(.gravity, unit: "g")]
        XCTAssertEqual(states(manifest(handle, rate: 40))[.kinds], .notMeasured)
        XCTAssertEqual(states(manifest(handle, rate: 50))[.kinds], .available)
        handle.channels.removeFirst()
        XCTAssertEqual(states(manifest(handle))[.strokes], .notMeasured)

        let silent = DeviceInfo.iPhone(id: "p", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: nil)
        let alone = FilmRecord(device: silent, keeps: .all, fromT: 0, toT: 1, withoutWatch: true)
        XCTAssertEqual(states(nil, alone), [.strokes: .notMeasured, .kinds: .notMeasured, .swingSpeed: .notMeasured, .places: .available, .plays: .notMeasured, .heart: .notMeasured])
        XCTAssertEqual(states(nil, alone, hasVideo: false)[.places], .lost)
        XCTAssertEqual(states(nil)[.strokes], .lost, "the Watch may still send it")
        XCTAssertEqual(states(manifest(nil), hasVideo: false)[.plays], .notMeasured)
    }
}
