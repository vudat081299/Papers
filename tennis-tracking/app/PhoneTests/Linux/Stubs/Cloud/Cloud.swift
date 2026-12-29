import Foundation

/// Stands in for the one that needs the keychain.
struct KeychainTokenStore: TokenStore {
    func load() throws -> CloudTokens? { nil }
    func save(_ tokens: CloudTokens) throws {}
    func clear() throws {}
}

/// Stands in for the one that needs the Network framework.
@MainActor
final class NetworkWatch {
    func start(_ onReturn: @escaping @MainActor () -> Void) {}
}
