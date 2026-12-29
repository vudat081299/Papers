import Foundation
import XCTest
@testable import TennisCore

/// The wrist on the iPhone while the session is played.
final class LiveTests: XCTestCase {
    private let id = "11111111-2222-3333-4444-555555555555"

    private func packet(_ samples: [MotionSample], bpm: Int? = nil, session: String? = nil) -> LivePacket {
        LivePacket(sessionID: session ?? id, clockOffset: 5, samples: samples, bpm: bpm, sentAt: 100)
    }

    func testPacketLayoutAndRoundTrip() throws {
        var sent = packet(still(1, from: 7, seq: 40, swings: [7.5]), bpm: 141)
        var data = try XCTUnwrap(LivePacket.encode(sent))
        XCTAssertEqual(data.count, 48 + 100 * 64)
        XCTAssertEqual(data.prefix(4), Data("TLIV".utf8))
        XCTAssertEqual(Array(data[4..<10]), [1, 0, 48, 0, 0x11, 0x11])
        XCTAssertEqual(Array(data[32..<40]), [100, 0, 0, 0, 0, 0, 141, 0])
        XCTAssertEqual(data.dropFirst(48), MotionFile.encode(sent.samples, chunkIndex: 0).dropFirst(32), "samples as in a file")
        XCTAssertEqual(try LivePacket.decode(data), sent)
        XCTAssertEqual(try LivePacket.decode((Data([0]) + data).dropFirst()), sent)
        sent = LivePacket(sessionID: id, clockOffset: -1, samples: still(0.1, from: 0), absent: [.acc, .quat], sentAt: 1)
        data = try XCTUnwrap(LivePacket.encode(sent))
        XCTAssertEqual(data.count, 48 + 10 * 40)
        XCTAssertEqual(try LivePacket.decode(data), sent)
        XCTAssertThrowsError(try LivePacket.decode(data.dropLast(1)))
        XCTAssertThrowsError(try LivePacket.decode(Data("nope".utf8)))
        XCTAssertThrowsError(try LivePacket.decode(try XCTUnwrap(LivePacket.encode(packet(still(2, from: 0))))), "over the limit")
        XCTAssertNil(LivePacket.encode(packet([], session: "x")))
    }

    func testPhoneStateCarriesLiveAndNoCamera() throws {
        let info = SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right)
        let state = PhoneState(session: info, camera: .off, live: true, sentAt: 5)
        XCTAssertEqual(LinkMessage(dictionary: LinkMessage.phone(state).dictionary), .phone(state))
        XCTAssertNil(state.warning(sessionID: id, silence: 1000), "nobody misses a camera that was never on")
        XCTAssertNil(LinkMessage.phone(PhoneState(session: info)).dictionary["live"])
    }

    func testTheOutletDropsTheOldestWhenThePhoneIsSlow() {
        var outlet = LiveOutlet()
        XCTAssertNil(outlet.next())
        outlet.add(still(1.5, from: 0))
        XCTAssertEqual(outlet.next()?.map(\.seq), Array(0..<100))
        XCTAssertEqual(outlet.next()?.count, 50)
        XCTAssertNil(outlet.next())
        outlet.add(still(5, from: 10, seq: 1000))
        let packets = (0..<4).compactMap { _ in outlet.next() }
        XCTAssertEqual(packets.map(\.count), [100, 100, 1])
        XCTAssertEqual(packets.last?.last?.seq, 1499)
    }

    func testTheFeedCountsWhatIsMissingAndIgnoresWhatIsThere() {
        var feed = LiveFeed()
        let all = still(20, from: 0)
        feed.receive(packet(Array(all[0..<100]), bpm: 120))
        feed.receive(packet(Array(all[50..<150])))
        feed.receive(packet(Array(all[0..<100])))
        XCTAssertEqual([feed.received, feed.missed, feed.bpm], [150, 0, 120])
        feed.receive(packet(Array(all[170..<270])))
        XCTAssertEqual([feed.received, feed.missed], [250, 20])
        for start in stride(from: 270, to: 2000, by: 100) { feed.receive(packet(Array(all[start..<min(start + 100, 2000)]))) }
        XCTAssertEqual(feed.samples.first?.t ?? 0, 9.99, accuracy: 0.011)
        XCTAssertEqual(feed.samples.last?.seq, 1999)
        feed.receive(packet(still(1, from: 0), session: SessionInfo.newID()))
        XCTAssertEqual([feed.received, feed.missed, feed.bpm], [100, 0, nil], "another session")
    }

    func testTheFeedFindsTheStrokesOfTheWholeRecording() throws {
        var random = SplitMix64(seed: 3)
        var swings: [Double] = [], t = 2.0
        while t < 60 {
            swings.append(t)
            t += [0.3, 0.5, 0.79, 0.81, 1.5, 3][Int(random.next() % 6)]
        }
        var all = still(63, from: 0)
        for index in all.indices {
            for (n, swing) in swings.enumerated() { all[index].gyro.x += Float(exp(-pow((all[index].t - swing) / 0.05, 2)) * (10 + Double(n % 5))) }
        }
        let whole = StrokeDetector.peaks(t: all.map(\.t), dps: all.map(\.gyroDPS)).map { all[$0].t }
        var feed = LiveFeed()
        var seen: Set<Double> = []
        for start in stride(from: 0, to: all.count, by: 20) {
            feed.receive(packet(Array(all[start..<min(start + 20, all.count)])))
            let settled = feed.strokes.filter(\.isSettled)
            XCTAssertTrue(seen.isSubset(of: settled.map(\.t)), "a settled stroke stays")
            for stroke in settled where !seen.contains(stroke.t) {
                seen.insert(stroke.t)
                let near = try XCTUnwrap(feed.samples(around: stroke))
                XCTAssertNotNil(MotionWindow.make(samples: near, center: stroke.t, racketHand: .right))
                XCTAssertGreaterThan(stroke.peakDPS, 400)
            }
        }
        XCTAssertGreaterThan(whole.count, 15)
        XCTAssertEqual(feed.strokes.map(\.t), whole)
        XCTAssertTrue(feed.strokes.allSatisfy(\.isSettled))
    }

    func testAStrokeIsShownAtOnceAndAskedAboutOnlyWhenItIsComplete() throws {
        var feed = LiveFeed()
        let all = still(4, from: 0, swings: [2])
        feed.receive(packet(Array(all[0..<100])))
        feed.receive(packet(Array(all[100..<200])))
        XCTAssertEqual(feed.strokes, [])
        feed.receive(packet(Array(all[200..<220])))
        let fresh = try XCTUnwrap(feed.strokes.first)
        XCTAssertEqual(fresh.t, 2)
        XCTAssertFalse(fresh.isSettled)
        XCTAssertNil(feed.samples(around: fresh))
        feed.receive(packet(Array(all[220..<290])))
        XCTAssertNotNil(feed.samples(around: try XCTUnwrap(feed.strokes.first)))
    }

    func testLostSamplesGiveNoWindow() throws {
        var feed = LiveFeed()
        let all = still(4, from: 0, swings: [2])
        for range in [0..<100, 100..<150, 170..<270, 270..<370] { feed.receive(packet(Array(all[range]))) }
        let stroke = try XCTUnwrap(feed.strokes.first)
        XCTAssertNil(MotionWindow.make(samples: try XCTUnwrap(feed.samples(around: stroke)), center: stroke.t, racketHand: .right))
        XCTAssertEqual(feed.missed, 20)
    }

    // MARK: The recording behind it

    func testThePipelineFeedsTheLiveViewAndReportsChunks() async throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        do {
            let first = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
            try first.append(still(2, from: 0))
        }
        let writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100)
        let (chunks, batches) = (Box<Int>(), Box<[MotionSample]>())
        // Longer than the test: only the live view may take the samples early.
        let pipeline = RecordingPipeline(writer: writer, timeShift: 10, interval: 60, onChunkClosed: { chunks.add($0.index) }, onProgress: { _ in },
                                         onFailure: { XCTFail("\($0)") })
        pipeline.start()
        pipeline.startLive { batches.add($0) }
        try await Task.sleep(nanoseconds: 50_000_000)
        func feed(_ t: Double) { pipeline.buffer.append(t: t, acc: .zero, gyro: .zero, gravity: .zero, quaternion: (0, 0, 0, 1)) }
        for i in 0..<50 { feed(Double(i) / 100) }
        for _ in 0..<100 where batches.values.isEmpty { try await Task.sleep(nanoseconds: 20_000_000) }
        pipeline.stopLive()
        XCTAssertEqual(batches.values.joined().map(\.seq), Array(200..<250))
        XCTAssertEqual(batches.values.first?.first?.t, 10)
        feed(0.5)
        feed(65)
        pipeline.addHeart(0.4, bpm: 122)
        pipeline.setEnergy(3)
        let manifest = try await pipeline.finish()
        XCTAssertEqual(batches.values.joined().count, 50)
        XCTAssertEqual(chunks.values, [0, 1], "the last one travels with the manifest")
        XCTAssertEqual(manifest.chunks.map(\.count), [200, 51, 1])
        XCTAssertEqual(manifest.heart, [HeartReading(t: 10.4, bpm: 122)])
        XCTAssertEqual(manifest.energyKcal, 3)
    }
}
