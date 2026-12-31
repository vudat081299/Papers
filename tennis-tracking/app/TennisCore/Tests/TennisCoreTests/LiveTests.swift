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
        let long = packet(still(5, from: 0))
        data = try XCTUnwrap(LivePacket.encode(long))
        XCTAssertEqual(data.count, 48 + 500 * 64, "five seconds in one message")
        XCTAssertEqual(try LivePacket.decode(data), long)
        XCTAssertThrowsError(try LivePacket.decode(try XCTUnwrap(LivePacket.encode(packet(still(6.01, from: 0))))), "over the limit")
        XCTAssertNil(LivePacket.encode(packet([], session: "x")))
    }

    func testPhoneStateCarriesLiveAndNoCamera() throws {
        let info = SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right)
        let state = PhoneState(session: info, camera: .off, live: .second, sentAt: 5)
        for every in LiveInterval.allCases {
            let state = PhoneState(session: info, camera: .off, live: every, sentAt: 5)
            XCTAssertEqual(LinkMessage(dictionary: LinkMessage.phone(state).dictionary), .phone(state))
        }
        var old = LinkMessage.phone(state).dictionary
        for unknown in [0.0, 3, -1] {
            old["live_every"] = unknown
            XCTAssertEqual(LinkMessage(dictionary: old), .phone(state), "a rate this Watch does not know")
        }
        old["live_every"] = nil
        XCTAssertEqual(LinkMessage(dictionary: old), .phone(PhoneState(session: info, camera: .off, live: .fifth, sentAt: 5)), "an older iPhone app")
        XCTAssertNil(state.warning(sessionID: id, silence: 1000), "nobody misses a camera that was never on")
        XCTAssertNil(LinkMessage.phone(PhoneState(session: info)).dictionary["live"])
    }

    func testTheOutletDropsTheOldestWhenThePhoneIsSlow() {
        var outlet = LiveOutlet(every: .fifth)
        XCTAssertNil(outlet.next())
        outlet.add(still(0.6, from: 0))
        XCTAssertEqual(outlet.next()?.map(\.seq), Array(0..<60))
        XCTAssertNil(outlet.next())
        outlet.add(still(5, from: 10, seq: 1000))
        XCTAssertEqual(outlet.next()?.map(\.seq), Array(1299..<1399), "an older iPhone app takes no longer packet")
        XCTAssertEqual(outlet.next()?.map(\.seq), Array(1399..<1499))
        XCTAssertEqual(outlet.next()?.map(\.seq), [1499])
        outlet.every = .fiveSeconds
        outlet.add(still(20, from: 100, seq: 5000))
        XCTAssertEqual(outlet.next()?.count, LivePacket.maxSamples)
        XCTAssertNil(outlet.next(), "the rest is not a packet yet")
        outlet.add(still(1, from: 120, seq: 7000))
        XCTAssertEqual(outlet.next()?.last?.seq, 7099)
    }

    func testRarePacketsLoseNoSample() {
        for every in LiveInterval.allCases {
            var outlet = LiveOutlet(every: every)
            var sent: [[MotionSample]] = []
            for start in stride(from: 0, to: 6000, by: 20) {
                outlet.add(still(0.2, from: Double(start) / 100, seq: UInt32(start)))
                while let packet = outlet.next() { sent.append(packet) }
            }
            XCTAssertEqual(sent.joined().map(\.seq), Array(0..<6000), "\(every)")
            XCTAssertEqual(Set(sent.map(\.count)), [Int(every.seconds * 100)])
        }
        var outlet = LiveOutlet(every: .fiveSeconds)
        outlet.add(still(3, from: 0))
        XCTAssertNil(outlet.next())
        outlet.every = .fifth
        XCTAssertEqual((0..<4).map { _ in outlet.next()?.count }, [100, 100, 100, nil], "a new interval holds at once for what waits")
    }

    func testALumpIsCutIntoEvenParts() {
        var drip = LiveDrip()
        XCTAssertNil(drip.next(reached: .infinity))
        let lump = still(5, from: 3.07)
        drip.add(lump)
        XCTAssertNil(drip.next(reached: 3.06))
        XCTAssertEqual(drip.next(reached: 3.07), Array(lump[0..<20]))
        XCTAssertNil(drip.next(reached: 3.26))
        var parts: [[MotionSample]] = []
        while let part = drip.next(reached: .infinity) { parts.append(part) }
        XCTAssertEqual(parts.map(\.count), Array(repeating: 20, count: 24))
        XCTAssertEqual(parts.joined().map(\.seq), lump[20...].map(\.seq))
        // By time, so the parts behind a hole do not come too early.
        drip.add(still(0.3, from: 10) + still(0.3, from: 11.05, seq: 500))
        parts = []
        while let part = drip.next(reached: .infinity) { parts.append(part) }
        XCTAssertEqual(parts.map(\.count), [20, 10, 15, 15])
        XCTAssertEqual(parts.map { ($0[0].t * 100).rounded() }, [1000, 1020, 1105, 1120])
    }

    func testOnlyAFewPacketsAreOnTheirWayAtOnce() throws {
        XCTAssertEqual(LiveInterval.allCases.map { LiveWindow(every: $0).lostAfterSeconds }, [5, 5, 5, 10])
        var window = LiveWindow()
        let tickets = (0..<3).map { _ in window.open(now: 10) }
        XCTAssertEqual(tickets, [1, 2, 3])
        XCTAssertNil(window.open(now: 14.9))
        window.close(2)
        XCTAssertEqual(window.open(now: 14.9), 4)
        XCTAssertNil(window.open(now: 14.9))
        XCTAssertEqual(window.open(now: 15), 5, "packets nobody answered count as lost")
    }

    func testTheFeedCountsWhatIsMissingAndIgnoresWhatIsThere() {
        var feed = LiveFeed()
        let all = still(30, from: 0)
        feed.receive(packet(Array(all[0..<100]), bpm: 120))
        feed.receive(packet(Array(all[50..<150])))
        feed.receive(packet(Array(all[0..<100])))
        XCTAssertEqual([feed.received, feed.missed, feed.bpm], [150, 0, 120])
        feed.receive(packet(Array(all[170..<270])))
        XCTAssertEqual([feed.received, feed.missed], [250, 20])
        for start in stride(from: 270, to: 3000, by: 100) { feed.receive(packet(Array(all[start..<min(start + 100, 3000)]))) }
        XCTAssertEqual(feed.samples.first?.t ?? 0, 9.99, accuracy: 0.011)
        XCTAssertEqual(feed.samples.last?.seq, 2999)
        feed.receive(packet(still(1, from: 0), session: SessionInfo.newID()))
        XCTAssertEqual([feed.received, feed.missed, feed.bpm], [100, 0, nil], "another session")
    }

    /// Its numbers go on where they stopped, only the time tells.
    func testAWatchThatWasRestartedMissesWhatItDidNotMeasure() {
        var feed = LiveFeed()
        feed.receive(packet(still(1, from: 0)))
        feed.receive(packet(still(1, from: 9, seq: 100)))
        XCTAssertEqual([feed.received, feed.missed], [200, 800])
        // A lost packet is counted by its numbers, a small step of the clock not at all.
        feed.receive(packet(still(1, from: 12, seq: 400)))
        feed.receive(packet(still(1, from: 13.3, seq: 500)))
        XCTAssertEqual(feed.missed, 1_000)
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

    /// Somebody who shows the app swings again and again without a pause.
    func testSwingsWithoutAPauseAreSettledAsTheyCome() throws {
        for (seed, step) in [(1, 0.5), (2, 0.6), (3, 0.7), (4, 0.79)] as [(UInt64, Double)] {
            var random = SplitMix64(seed: seed)
            let swings = (0..<80).map { (t: 2 + Double($0) * step, height: 12 + Double(random.next() % 1000) / 60) }
            var all = still(swings.last!.t + 3, from: 0)
            for index in all.indices {
                for swing in swings where abs(swing.t - all[index].t) < 0.4 { all[index].gyro.x += Float(exp(-pow((all[index].t - swing.t) / 0.05, 2)) * swing.height) }
            }
            let speed = all.map(\.gyroDPS)
            var feed = LiveFeed()
            var known: [LiveStroke] = []
            for start in stride(from: 0, to: all.count, by: 20) {
                feed.receive(packet(Array(all[start..<min(start + 20, all.count)])))
                let settled = feed.strokes.filter(\.isSettled)
                XCTAssertEqual(Array(settled.prefix(known.count)), known, "a settled stroke neither goes nor changes")
                XCTAssertEqual(Set(feed.strokes.map(\.id)).count, feed.strokes.count)
                known = settled
                // The fastest peak within reach is certain at once.
                let last = feed.samples.last!.t
                for swing in swings where swing.t < last - 0.83 {
                    let near = swings.filter { abs($0.t - swing.t) < 0.85 }
                    guard near.allSatisfy({ $0.height <= swing.height }) else { continue }
                    XCTAssertTrue(settled.contains { abs($0.t - swing.t) < 0.015 }, "swing at \(swing.t), now \(last)")
                }
            }
            XCTAssertEqual(feed.strokes.map(\.t), StrokeDetector.peaks(t: all.map(\.t), dps: speed).map { all[$0].t })
            XCTAssertGreaterThan(known.count, 20)
        }
    }

    func testAFasterPeakOfTheSameSwingKeepsTheID() {
        XCTAssertEqual(LiveStroke.ids(for: [5, 6], from: [(4.6, 4.7)]), [4.6, 6])
        XCTAssertEqual(LiveStroke.ids(for: [4.7, 5.6], from: [(4.6, 5.6)]), [4.7, 4.6], "the same peak first")
        XCTAssertEqual(LiveStroke.ids(for: [9], from: [(4.6, 4.7)]), [9])
    }

    // MARK: On to the web

    func testTheRowForTheWeb() throws {
        var feed = LiveFeed()
        let info = SessionInfo(sessionID: id, playerID: "secret", racketHand: .right, watchWrist: .right)
        let all = still(6, from: 50, swings: [54])
        for start in stride(from: 0, to: 600, by: 100) where start != 400 { feed.receive(packet(Array(all[start..<(start + 100)]))) }
        let strokes = (0..<20).map { WebLive.Stroke(id: 50 + Double($0), t: 50.5 + Double($0), firstT: 50, clockOffset: 5, kind: $0 == 19 ? nil : .forehand, confidence: nil, dps: 900.4, settled: true) }
        let row = WebLive(info: info, state: .playing, feed: feed, count: 20, strokes: strokes)
        XCTAssertEqual(row.strokes.map(\.tS), (8..<20).map { Double($0) + 0.5 })
        XCTAssertEqual(row.strokes.last?.at, 74.5)
        XCTAssertEqual(row.curve.toS, 5.96)
        XCTAssertEqual(row.curve.dps.count, 75)
        // From 3.99 to 5 s nothing came.
        let gone = row.curve.dps.indices.filter { row.curve.dps[$0] == nil }.map { 5.96 - Double(74 - $0) * 0.04 }
        XCTAssertEqual(gone.first ?? 0, 4, accuracy: 0.001)
        XCTAssertEqual(gone.last ?? 0, 4.96, accuracy: 0.001)
        let json = String(decoding: try JSONEncoder().encode(row), as: UTF8.self)
        XCTAssertFalse(json.contains("secret"))
        let made = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any])
        XCTAssertEqual(Set(made.keys), ["v", "session_id", "started_at", "state", "measures_swing", "bpm", "count", "every_s", "curve", "strokes"])
        XCTAssertTrue(made["bpm"] is NSNull)
        let last = try XCTUnwrap((made["strokes"] as? [[String: Any]])?.last)
        XCTAssertEqual(Set(last.keys), ["id", "t_s", "at", "kind", "confidence", "swing_dps", "settled"])
        XCTAssertTrue(last["kind"] is NSNull)
        XCTAssertEqual(last["swing_dps"] as? Int, 900)
        XCTAssertEqual(made["every_s"] as? Double, 1)
        XCTAssertEqual(LiveInterval.allCases.map(WebLive.curveSeconds), [3, 3, 4, 10], "always more than one packet")
        XCTAssertEqual(WebLive(info: info, state: .over, feed: LiveFeed(), count: 0, strokes: []).curve.dps, [])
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
