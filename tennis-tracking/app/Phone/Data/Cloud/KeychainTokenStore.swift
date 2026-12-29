import Foundation
import Security

struct KeychainTokenStore: TokenStore {
    struct Failure: Error { let status: OSStatus }

    private var item: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: (Bundle.main.bundleIdentifier ?? "TennisTracking") + ".cloud",
         kSecAttrAccount as String: "login"]
    }

    func load() throws -> CloudTokens? {
        var query = item
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var found: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &found)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let data = found as? Data else { throw Failure(status: status) }
        // One that an older version wrote differently is as good as none.
        return try? JSONDecoder().decode(CloudTokens.self, from: data)
    }

    func save(_ tokens: CloudTokens) throws {
        // After the first unlock, because a file of the Watch can start the app while the phone is locked.
        // Never in a backup: on a second phone the same refresh token would end the login of both.
        let values: [String: Any] = [kSecValueData as String: try JSONEncoder().encode(tokens),
                                     kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        var status = SecItemUpdate(item as CFDictionary, values as CFDictionary)
        if status == errSecItemNotFound { status = SecItemAdd(item.merging(values) { $1 } as CFDictionary, nil) }
        guard status == errSecSuccess else { throw Failure(status: status) }
    }

    func clear() throws {
        let status = SecItemDelete(item as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else { throw Failure(status: status) }
    }
}
