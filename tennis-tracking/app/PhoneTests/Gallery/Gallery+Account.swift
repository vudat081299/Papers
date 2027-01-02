import SwiftUI
import TennisCore
@testable import TennisTracking

extension Gallery {
    static let account: [GalleryPage] = steps + signedIn + [
        GalleryPage("account-closed") { _ in AccountFrame { AccountClosedPart() } },
        GalleryPage("account-consent") { _ in AccountFrame { SendConsentPart(email: email, onAgree: {}, onSignOut: {}) } },
        GalleryPage("account-fetch-only") { _ in
            AccountFrame {
                VStack(spacing: Space.l) {
                    FetchOnlyPart(summary: AccountSummary(email: email, shelf: .init(shown: 9, hidden: 2)), onFetch: {}, onShowHidden: {})
                    FetchOnlyPart(summary: AccountSummary(email: email, shelf: .init(shown: 9, unfetched: 3), activity: .failed(.offline)), onFetch: {}, onShowHidden: {})
                    FetchOnlyPart(summary: AccountSummary(email: email, activity: .running(CloudProgress(done: 2, total: 10, isFetching: true))), onFetch: {}, onShowHidden: {})
                }
            }
        },
        GalleryPage("account-password") { data in
            ChangePasswordView(account: CloudAccount(userID: "u", email: email), client: CloudClient(config: CloudConfig(url: "https://example.com", key: "k"), http: NoAnswer(), store: KeychainTokenStore()))
        },
        GalleryPage("account-marks") { _ in MarksSheet() },
    ]

    private static let email = "player@example.com"

    private static let steps: [GalleryPage] = [("sign-in", AccountForm.Step.signIn), ("sign-up", .signUp), ("recover", .recover), ("confirm", .confirm), ("recover-sent", .recoverSent)]
        .map { name, step in
            GalleryPage("account-\(name)") { data in
                let form = AccountForm(cloud: data.app.cloud, step: step)
                form.email = email
                // As it is after signing up.
                if step == .confirm { form.password = "12345678" }
                return AccountFrame { AccountFormView(form: form) }
            }
        }

    private static let signedIn: [GalleryPage] = [
        page("done") { $0.online = 12; $0.lastSync = Date(timeIntervalSince1970: 1_768_200_000) },
        page("unfinished") { $0.online = 12; $0.unfinished = 1; $0.lastSync = Date(timeIntervalSince1970: 1_768_200_000) },
        page("sending") { $0.online = 10; $0.waiting = 2; $0.activity = .running(CloudProgress(done: 0, total: 2)) },
        page("fetching") { $0.activity = .running(CloudProgress(done: 2, total: 10, isFetching: true)) },
        page("fetched") { $0.shelf = .init(shown: 9, unread: 1, hidden: 2); $0.fuller = 1; $0.lastSync = Date(timeIntervalSince1970: 1_768_200_000) },
        page("full") { $0.shelf = .init(shown: 9, unfetched: 14); $0.lastSync = Date(timeIntervalSince1970: 1_768_200_000) },
        page("offline") { $0.online = 10; $0.waiting = 2; $0.activity = .failed(.offline); $0.lastSync = Date(timeIntervalSince1970: 1_768_200_000) },
        page("notes") { $0.online = 9; $0.refused = 1; $0.foreign = 2; $0.isAutomatic = false },
    ]

    private static func page(_ name: String, _ change: @escaping (inout AccountSummary) -> Void) -> GalleryPage {
        GalleryPage("account-\(name)") { _ in
            var summary = AccountSummary(email: email)
            change(&summary)
            return AccountFrame { AccountPage(summary: summary, isAutomatic: .constant(summary.isAutomatic), onSync: {}, onShowHidden: {}, onPassword: {}, onSignOut: {}, onDelete: {}) }
        }
    }
}

private struct NoAnswer: HTTPSending {
    func send(_ request: HTTPRequest) async throws -> HTTPReply { throw CloudError.offline }
}

/// As `AccountView` shows its parts.
private struct AccountFrame<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        NavigationStack {
            ScrollView { content.padding(Space.l) }
                .screenBackground()
                .navigationTitle("Tài khoản")
                .navigationBarTitleDisplayMode(.inline)
        }
    }
}

/// The heading of the first page with each mark.
private struct MarksSheet: View {
    private let menu = HomeMenu(canExport: true, onSettings: {}, onAccount: {}, onExport: {})

    var body: some View {
        VStack(spacing: Space.xl) {
            ForEach([CloudMark.online, .waiting, nil], id: \.self) { mark in
                HomeHeading(eyebrow: "Buổi gần nhất", title: "Thứ Hai, 12 tháng 1", cloud: mark, menu: menu) {}
            }
        }
        .nightScreen()
    }
}
