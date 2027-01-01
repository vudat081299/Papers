import Foundation

public enum WCSessionActivationState: Int, Sendable { case notActivated, inactive, activated }

public class WCSessionFile {
    public var fileURL: URL { fatalError("not used on Linux") }
    public var metadata: [String: Any]? { nil }
}

public class WCSessionUserInfoTransfer {
    public var userInfo: [String: Any] { [:] }
}

public protocol WCSessionDelegate: AnyObject {
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?)
    func sessionDidBecomeInactive(_ session: WCSession)
    func sessionDidDeactivate(_ session: WCSession)
}

public class WCSession {
    public static func isSupported() -> Bool { false }
    public static let `default` = WCSession()
    public weak var delegate: (any WCSessionDelegate)?
    public var activationState: WCSessionActivationState { .notActivated }
    public var isPaired: Bool { false }
    public var isWatchAppInstalled: Bool { false }
    public var watchDirectoryURL: URL? { nil }
    public var isReachable: Bool { false }
    public func activate() {}
    public func sendMessage(_ message: [String: Any], replyHandler: (([String: Any]) -> Void)?, errorHandler: ((Error) -> Void)? = nil) {}
    public var applicationContext: [String: Any] { [:] }
    public func updateApplicationContext(_ applicationContext: [String: Any]) throws {}
    @discardableResult
    public func transferUserInfo(_ info: [String: Any]) -> WCSessionUserInfoTransfer { WCSessionUserInfoTransfer() }
    public var outstandingUserInfoTransfers: [WCSessionUserInfoTransfer] { [] }
}
