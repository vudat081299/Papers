import Foundation

/// Where the project of the app's owner is. The key is the public one; the rows are guarded by the login.
struct CloudConfig: Decodable, Equatable, Sendable {
    let url: String
    let key: String

    /// The page that shows the sessions. Links in e-mails of the server lead there too.
    static let dashboard = URL(string: "https://vudat081299.github.io/Papers/pages/tennis-dashboard.html")!

    /// `nil` while the owner has not opened a project: `url` in `cloud.json` is empty.
    static func bundled() -> CloudConfig? {
        guard let file = Bundle.main.url(forResource: "cloud", withExtension: "json"), let data = try? Data(contentsOf: file) else { return nil }
        return read(data)
    }

    static func read(_ data: Data) -> CloudConfig? {
        guard let config = try? JSONDecoder().decode(CloudConfig.self, from: data), !config.key.isEmpty,
              let url = URL(string: config.url), url.scheme == "https", url.host != nil else { return nil }
        return config
    }
}
