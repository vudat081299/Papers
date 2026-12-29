import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The numbers beside a playing video, the heart rate of a session, and what the devices said about themselves.
final class VitalsTests: XCTestCase {
    /// Watch clock from 5000 s, film from 90000 s; a minute after the Watch began.
    private func bundle(device: DeviceInfo? = .appleWatch(id: "w", model: "Watch7,5", os: nil, wrist: .left, readsHeart: true), heart: [HeartReading]? = [
        HeartReading(t: 5060, bpm: 120), HeartReading(t: 5070, bpm: 130),
    ]) -> SessionBundle {
        var bundle = SessionBundle(info: SessionInfo(playerID: "p", racketHand: .left, watchWrist: .left))
        bundle.manifest = MotionManifest(sessionID: "s", sampleRate: 100, sampleCount: 60_001, firstT: 5000, lastT: 5600, gaps: [], marks: [], chunks: [], device: device, heart: heart)
        bundle.hasVideo = true
        bundle.frames = [90_060, 90_160]
        bundle.sync = SyncRecord(a: 1, b: 85_000, status: .ok)
        return bundle
    }

    private let curve = ClipCurve(span: 8...12, points: [CurvePoint(time: 10, dps: 1000), CurvePoint(time: 10.02, dps: 1200), CurvePoint(time: 10.5, dps: 40)])

    // MARK: The moment on screen

    func testTheNumbersBelongToTheMomentOnScreen() throws {
        let reader = try XCTUnwrap(MomentReader(bundle()))
        let moment = reader.at(10.01, on: curve)
        XCTAssertEqual(moment.bpm, 130)
        XCTAssertEqual(try XCTUnwrap(moment.dps), 1100, accuracy: 0.001)
        XCTAssertEqual(moment.second, 70.01, accuracy: 0.001)
        XCTAssertEqual(reader.spoken(moment), "nhịp tim 130, cổ tay xoay 1.100 độ mỗi giây, phút 1:10")
        // Neither number is made up where nothing was measured.
        let empty = reader.at(30, on: curve)
        XCTAssertNil(empty.bpm)
        XCTAssertNil(empty.dps)
        XCTAssertNil(reader.at(10.2, on: curve).dps)
        XCTAssertNil(reader.at(10, on: nil).dps, "the curve is still read")
    }

    func testANumberTheSessionLacksHasNoPlace() throws {
        var bundle = bundle(heart: nil)
        bundle.info.watchWrist = .right
        let reader = try XCTUnwrap(MomentReader(bundle))
        XCTAssertFalse(reader.hasHeart)
        XCTAssertFalse(reader.hasSwing, "the other wrist says nothing about the swing")
        XCTAssertEqual(reader.spoken(reader.at(10, on: curve)), "phút 1:10")
        bundle.sync?.status = .failed
        XCTAssertNil(MomentReader(bundle))
        bundle.sync = nil
        XCTAssertNil(MomentReader(bundle))
    }

    // MARK: The session

    func testTheHeartRateOfASession() throws {
        let readings = [(0, 100), (5, 110), (10, 120), (100, 170), (105, 160)].map { HeartReading(t: 5000 + Double($0.0), bpm: $0.1) }
        let line = try XCTUnwrap(HeartLine(readings, startT: 5000, seconds: 200, misses: [10.0 / 60, 50.0 / 60, 100.0 / 60]))
        XCTAssertEqual([line.highest, line.lowest, line.average], [170, 100, 132])
        XCTAssertEqual(line.pieces.map(\.count), [3, 2], "nothing is drawn where nothing was measured")
        XCTAssertEqual(line.misses, [.init(along: 0.05, bpm: 120), .init(along: 0.5, bpm: 170)])
        XCTAssertEqual(line.missesLeftOut, 1)
        XCTAssertEqual(line.height(of: 100), 0, accuracy: 0.001)
        XCTAssertEqual(line.height(of: 170), 1, accuracy: 0.001)
        XCTAssertNil(HeartLine([], startT: 0, seconds: 200, misses: []))
        let calm = try XCTUnwrap(HeartLine(Array(readings.prefix(2)), startT: 5000, seconds: 200, misses: []))
        XCTAssertEqual(calm.height(of: 110) - calm.height(of: 100), 0.25, accuracy: 0.001)
    }

    // MARK: Devices

    func testTheDevicesSayWhatTheyAre() {
        var bundle = bundle()
        bundle.film = FilmRecord(device: .iPhone(id: "p", model: "iPhone16,1", os: nil, videoHeight: 1080, frameRate: 60, audioRate: 48_000), keeps: .all, fromT: 0, toT: 1)
        let facts = DataQuality(bundle).devices
        XCTAssertEqual(facts.lines.map(\.value), ["Apple Watch7,5", "cổ tay trái", "100", "2.000 °/s", "Apple iPhone16,1", "1080p, 60 hình mỗi giây"])
        XCTAssertNil(facts.notMeasured)
        XCTAssertEqual(Set(facts.lines.map(\.id)).count, facts.lines.count)
    }

    func testNotMeasuredIsNotLost() {
        let without = DataQuality(bundle(device: .appleWatch(id: "w", model: nil, os: nil, wrist: .left, readsHeart: false), heart: nil))
        XCTAssertEqual(without.devices.notMeasured, "Watch này không đo nhịp tim.")
        XCTAssertFalse(without.lines.contains { $0.title == "Nhịp tim" })
        let lost = DataQuality(bundle(heart: []))
        XCTAssertNil(lost.devices.notMeasured)
        XCTAssertEqual(lost.lines.first { $0.title == "Nhịp tim" }?.value, "không nhận được số nào")
        // Recorded before there was a device block: nothing new is said about it.
        let old = DataQuality(bundle(device: nil, heart: nil))
        XCTAssertEqual(old.devices, DeviceFacts(SessionBundle(info: SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right))))
        XCTAssertFalse(old.lines.contains { $0.title == "Nhịp tim" })
    }

    func testASensorWithoutAccelerationCannotNameStrokes() {
        let sensor = DeviceInfo(id: "r", kind: .racketSensor, maker: "X", placement: .racketHandle, channels: [DeviceChannel(.rotation, unit: "°/s", rateHz: 200, limit: 4000)])
        let facts = DataQuality(bundle(device: sensor, heart: nil)).devices
        XCTAssertEqual(facts.lines.map(\.value), ["X", "cán vợt", "200", "4.000 °/s"])
        XCTAssertEqual(facts.notMeasured, "Cảm biến này không đo đủ để app đoán loại cú; không đo nhịp tim.")
    }
}
