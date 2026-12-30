import Foundation
import TennisCore

/// What is typed about the highest heart rate, and what the app makes of it. Only a number that can be true is kept.
struct HeartMaxForm: Equatable {
    var birthYear: String
    var own: String
    private let year: Int

    init(birthYear: Int?, own: Int?, year: Int) {
        self.birthYear = birthYear.map { "\($0)" } ?? ""
        self.own = own.map { "\($0)" } ?? ""
        self.year = year
    }

    var knownBirthYear: Int? { Int(birthYear).flatMap { SessionHealth.hrMax(own: nil, birthYear: $0, year: year) == nil ? nil : $0 } }
    var knownOwn: Int? { Int(own).flatMap { SessionHealth.hrMaxRange.contains($0) ? $0 : nil } }
    var highest: Int? { SessionHealth.hrMax(own: knownOwn, birthYear: knownBirthYear, year: year) }

    /// Silent while a number is still being typed.
    var problem: String? {
        if own.count >= 3, knownOwn == nil { return "Nhịp tim tối đa phải từ \(SessionHealth.hrMaxRange.lowerBound) đến \(SessionHealth.hrMaxRange.upperBound)." }
        if birthYear.count >= 4, knownBirthYear == nil { return "Năm sinh này chưa đúng. Ví dụ: 1990." }
        return nil
    }

    var status: String {
        highest.map { "Đang dùng \($0) nhịp mỗi phút." } ?? "Chưa có số nào, nên app chưa chia vùng nhịp tim."
    }

    static let note = "Để chia vùng nhịp tim. Chưa gõ số của bạn thì app lấy 220 trừ số tuổi, chỉ là ước tính chung. Khi bạn đồng ý gửi số liệu, chỉ nhịp tim tối đa được gửi lên web; năm sinh ở lại trên iPhone này."
}
