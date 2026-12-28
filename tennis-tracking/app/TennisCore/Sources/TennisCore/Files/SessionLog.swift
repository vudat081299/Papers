import Foundation

/// A small text log inside the session folder, for finding out later what went wrong on court. Holds no personal data.
/// The file is opened and closed for every line, so a crash loses nothing. Lines are rare; never log per sample or frame.
public final class SessionLog: @unchecked Sendable {
    public static let fileName = "log.txt"
    /// Name on the iPhone of the log that came from the Watch.
    public static let watchFileName = "watch-log.txt"

    private let lock = NSLock()
    private var folder: URL?

    public init() {}

    /// The session that lines belong to from now on.
    public func follow(_ folder: URL?) { lock.withLock { self.folder = folder } }

    public func write(_ text: String, now: Date = Date()) {
        lock.withLock {
            guard let folder else { return }
            let line = Data((Timestamp.string(now) + " " + text + "\n").utf8)
            let file = folder.appendingPathComponent(Self.fileName)
            guard let handle = try? FileHandle(forWritingTo: file) else {
                // First line. Creates no folder: a deleted session must not come back as a log.
                try? line.write(to: file)
                return
            }
            defer { try? handle.close() }
            _ = try? handle.seekToEnd()
            try? handle.write(contentsOf: line)
        }
    }

    /// Domain and code of an error and of what caused it, without paths or names.
    public static func describe(_ error: Error) -> String {
        let error = error as NSError
        let own = "\(error.domain) \(error.code)"
        guard let cause = error.userInfo[NSUnderlyingErrorKey] as? NSError else { return own }
        return own + " < " + describe(cause)
    }
}

/// Problems of the disk reach us as Cocoa or POSIX errors, often one inside the other.
public func isDiskFull(_ error: Error) -> Bool {
    let error = error as NSError
    if error.domain == NSCocoaErrorDomain && error.code == CocoaError.fileWriteOutOfSpace.rawValue { return true }
    if error.domain == NSPOSIXErrorDomain && error.code == Int(ENOSPC) { return true }
    return (error.userInfo[NSUnderlyingErrorKey] as? NSError).map { isDiskFull($0) } ?? false
}
