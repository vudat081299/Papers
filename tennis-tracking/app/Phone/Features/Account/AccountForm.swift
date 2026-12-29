import Foundation
import Observation

/// Signing in, signing up and a forgotten password: one form in several steps.
@MainActor
@Observable
final class AccountForm {
    enum Step: Equatable {
        case signIn, signUp, recover
        /// Waiting for the player to open the link in the e-mail.
        case confirm
        case recoverSent
    }

    static let shortestPassword = 8

    private(set) var step: Step
    var email = ""
    var password = ""
    private(set) var isBusy = false
    private(set) var problem: String?
    /// Something that went well, such as a second e-mail.
    private(set) var note: String?

    @ObservationIgnored private let cloud: CloudCenter

    init(cloud: CloudCenter, step: Step = .signIn) { (self.cloud, self.step) = (cloud, step) }

    private var address: String { email.trimmingCharacters(in: .whitespacesAndNewlines) }

    var canSend: Bool {
        guard !isBusy, address.contains("@") else { return false }
        switch step {
        case .signIn, .confirm: return !password.isEmpty
        case .signUp: return password.count >= Self.shortestPassword
        case .recover, .recoverSent: return true
        }
    }

    func go(to step: Step) {
        // What was typed for one step is a guess in another; the address stays.
        if self.step != .confirm || step != .signIn { password = "" }
        (self.step, problem, note) = (step, nil, nil)
    }

    /// What each step is for; after a forgotten password, the e-mail once more.
    func send() async {
        guard canSend else { return }
        await perform { client in
            switch step {
            case .signIn, .confirm: await finish(try await client.signIn(email: address, password: password))
            case .signUp:
                switch try await client.signUp(email: address, password: password) {
                case .signedIn(let account): await finish(account)
                case .mustConfirm: step = .confirm
                }
            case .recover, .recoverSent:
                try await client.recover(email: address)
                if step == .recoverSent { note = "Đã gửi lại email." }
                step = .recoverSent
            }
        }
    }

    func sendConfirmationAgain() async {
        await perform { client in
            try await client.sendConfirmation(to: address)
            note = "Đã gửi lại email xác nhận."
        }
    }

    private func finish(_ account: CloudAccount) async {
        password = ""
        await cloud.signedIn(account)
    }

    private func perform(_ work: (CloudClient) async throws -> Void) async {
        guard let client = cloud.client, !isBusy else { return }
        (isBusy, problem, note) = (true, nil, nil)
        defer { isBusy = false }
        do {
            try await work(client)
        } catch CloudError.refused(_, "email_not_confirmed") {
            // The page of that step says what to do; a second try from there is told that it is still not done.
            if step == .confirm { problem = "Email chưa được xác nhận. Hãy bấm vào đường dẫn trong email trước." } else { step = .confirm }
        } catch {
            problem = AccountText.problem(error)
        }
    }
}
