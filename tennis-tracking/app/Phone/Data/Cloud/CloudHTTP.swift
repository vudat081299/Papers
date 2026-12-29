import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

struct HTTPRequest: Equatable, Sendable {
    var method: String
    var url: URL
    var headers: [String: String] = [:]
    var body: Data?
    /// Seconds without a word from the server; `nil`: as patient as usual.
    var timeout: Double?
}

struct HTTPReply: Sendable {
    var status: Int
    var body = Data()
    var isSuccess: Bool { (200..<300).contains(status) }
}

/// Throws only when no answer came.
protocol HTTPSending: Sendable {
    func send(_ request: HTTPRequest) async throws -> HTTPReply
}

struct NetworkHTTP: HTTPSending {
    private let session: URLSession

    init() {
        // Nothing about the account may stay in a cache or a cookie.
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = 30
        configuration.timeoutIntervalForResource = 120
        session = URLSession(configuration: configuration)
    }

    func send(_ request: HTTPRequest) async throws -> HTTPReply {
        var call = URLRequest(url: request.url)
        call.httpMethod = request.method
        call.httpBody = request.body
        if let timeout = request.timeout { call.timeoutInterval = timeout }
        for (name, value) in request.headers { call.setValue(value, forHTTPHeaderField: name) }
        let (data, response) = try await session.data(for: call)
        guard let response = response as? HTTPURLResponse else { throw CloudError.unreadable }
        return HTTPReply(status: response.statusCode, body: data)
    }
}
