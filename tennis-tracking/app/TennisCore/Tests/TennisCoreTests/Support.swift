import Foundation
import XCTest
@testable import TennisCore

/// The answers in `fixtures/`. The tests skip only while the whole folder is absent;
/// once it exists, a missing or unreadable file fails.
enum Fixtures {
    private static let folder = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("fixtures", isDirectory: true)

    static func load<T: Decodable>(_ type: T.Type, _ name: String) throws -> T {
        let files = (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []
        if !files.contains(where: { $0.hasSuffix(".json") }) {
            throw XCTSkip("No fixtures yet: run `python -m tennis_tracking fixtures`")
        }
        return try TennisJSON.read(type, from: folder.appendingPathComponent(name))
    }
}

/// The system that carries files to the iPhone. They wait until the test takes them out.
final class FakeSender: FileSender, @unchecked Sendable {
    private let lock = NSLock()
    private var files: [(URL, TransferMetadata)] = []
    private var firstShare = 0.0
    private var ready = true
    private(set) var sentCount = 0

    var canSend: Bool { get { lock.withLock { ready } } set { lock.withLock { ready = newValue } } }
    /// How much of the first file is over already.
    var share: Double { get { lock.withLock { firstShare } } set { lock.withLock { firstShare = newValue } } }
    func queued() -> [TransferMetadata] { lock.withLock { files.map(\.1) } }
    func outgoing() -> [OutgoingFile] { lock.withLock { files.enumerated().map { OutgoingFile(metadata: $1.1, share: $0 == 0 ? firstShare : 0) } } }
    func send(_ file: URL, metadata: TransferMetadata) { lock.withLock { files.append((file, metadata)); sentCount += 1 } }
    func cancel(where isUnwanted: (TransferMetadata) -> Bool) { lock.withLock { files.removeAll { isUnwanted($0.1) } } }
    func takeFirst() -> (URL, TransferMetadata)? { lock.withLock { files.isEmpty ? nil : files.removeFirst() } }
}

final class Box<T>: @unchecked Sendable {
    private let lock = NSLock()
    private var stored: [T] = []
    func add(_ value: T) { lock.withLock { stored.append(value) } }
    var values: [T] { lock.withLock { stored } }
}

/// `rate` samples a second from `start` on; `swings`: a fast turn at each of these times.
func still(_ seconds: Double, from start: Double, seq: UInt32 = 0, rate: Double = 100, swings: [Double] = []) -> [MotionSample] {
    (0..<Int((seconds * rate).rounded())).map { i in
        let t = start + Double(i) / rate
        let speed = swings.map { exp(-pow((t - $0) / 0.05, 2)) }.max() ?? 0
        return MotionSample(t: t, seq: seq + UInt32(i), acc: .zero, gyro: Vec3(x: Float(speed * 15), y: 0, z: 0), gravity: .zero, quat: .zero)
    }
}
