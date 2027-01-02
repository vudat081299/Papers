import Foundation
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

@MainActor
final class AccountTests: XCTestCase {
    private let server = FakeServer()

    private func makeForm() async -> (form: AccountForm, cloud: CloudCenter) {
        let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        let cloud = CloudCenter(client: CloudClient(config: .fake, http: server, store: MemoryTokens()), repository: repository, copies: CopyStore(folder: SessionFixture.temporary()), ledger: SessionFixture.temporary())
        await cloud.start()
        return (AccountForm(cloud: cloud), cloud)
    }

    func testSigningIn() async {
        let (form, cloud) = await makeForm()
        XCTAssertFalse(form.canSend)
        form.email = " a@example.com "
        form.password = "wrong"
        await form.send()
        XCTAssertEqual(form.problem, "Email hoặc mật khẩu chưa đúng.")
        XCTAssertNil(cloud.account)
        form.password = "password-a"
        await form.send()
        XCTAssertNil(form.problem)
        XCTAssertEqual(form.password, "", "forgotten once it is used")
        XCTAssertEqual(cloud.account?.email, "a@example.com")
    }

    func testSigningUpWithAConfirmation() async {
        let (form, cloud) = await makeForm()
        server.wantsConfirmation = true
        form.go(to: .signUp)
        form.email = "new@example.com"
        form.password = "short"
        XCTAssertFalse(form.canSend)
        form.password = "long enough"
        await form.send()
        XCTAssertEqual(form.step, .confirm)
        await form.send()
        XCTAssertEqual(form.step, .confirm)
        XCTAssertNotNil(form.problem)
        await form.sendConfirmationAgain()
        XCTAssertEqual(server.count("POST", "/auth/v1/resend"), 1)
        XCTAssertNotNil(form.note)
        server.accounts["new@example.com"]?.isConfirmed = true
        await form.send()
        XCTAssertEqual(cloud.account?.email, "new@example.com")
    }

    func testForgottenPassword() async {
        let (form, _) = await makeForm()
        form.email = "a@example.com"
        form.password = "guess"
        form.go(to: .recover)
        XCTAssertEqual(form.password, "")
        XCTAssertTrue(form.canSend)
        await form.send()
        XCTAssertEqual(form.step, .recoverSent)
        server.answer(.success(FakeServer.refusal(429, "over_email_send_rate_limit")))
        await form.send()
        XCTAssertEqual(form.problem, "Máy chủ vừa gửi quá nhiều email. Hãy thử lại sau khoảng một giờ.")
    }

    func testEveryRefusalHasWords() {
        let codes = ["invalid_credentials", "email_not_confirmed", "user_already_exists", "weak_password", "same_password", "email_address_invalid", "email_address_not_authorized",
                     "over_email_send_rate_limit", "over_request_rate_limit", "signup_disabled", "user_banned"]
        XCTAssertEqual(Set(codes.map { AccountText.problem(CloudError.refused(status: 400, code: $0)) }).count, codes.count)
        XCTAssertEqual(AccountText.problem(CloudError.refused(status: 500, code: "unexpected_failure")), "Máy chủ đang gặp lỗi. Hãy thử lại sau.")
    }

    func testSummary() {
        var summary = AccountSummary(email: "a@example.com")
        XCTAssertEqual(summary.title, "Chưa có buổi nào để gửi")
        summary.online = 7
        XCTAssertFalse(summary.needsSync)
        XCTAssertEqual(summary.title, "Đã lên web hết")
        summary.unfinished = 1
        XCTAssertEqual([summary.title, summary.remark], ["Các buổi đã phân tích đều lên web", "Chưa phân tích xong: 1 buổi, xong thì app tự gửi."])
        XCTAssertFalse(summary.needsSync)
        summary.isAutomatic = false
        XCTAssertEqual(summary.remark, "Chưa phân tích xong: 1 buổi, xong thì bấm Đồng bộ ngay.")
        summary.isAutomatic = true
        summary.waiting = 2
        XCTAssertEqual([summary.title, summary.remark], ["2 buổi đang chờ", "App tự gửi khi có mạng"])
        XCTAssertTrue(summary.needsSync)
        summary.activity = .running(CloudProgress(done: 1, total: 2))
        XCTAssertEqual([summary.title, summary.remark], ["Đang gửi", "Buổi 2 trên 2"])
        summary.activity = .running(CloudProgress(done: 2, total: 10, isFetching: true))
        XCTAssertEqual([summary.title, summary.remark], ["Đang tải về", "Buổi 3 trên 10"])
        summary.activity = .failed(.offline)
        XCTAssertEqual(summary.remark, "Không nối được với máy chủ. Kiểm tra mạng rồi thử lại. App sẽ tự thử lại.")
        XCTAssertEqual([CloudMark(.online), CloudMark(.refused), CloudMark(.removed), CloudMark(.foreign), CloudMark(nil)], [.online, .refused, .removed, nil, nil])

        var copies = AccountSummary(email: "a@example.com")
        copies.shelf.shown = 4
        XCTAssertEqual([copies.title, copies.remark], ["4 buổi tải từ web", "Buổi mới ghi bằng iPhone này sẽ tự lên web"])
    }
}
