import Foundation

/// What is typed about the player's body.
struct BodyForm: Equatable {
    var birthYear: String
    var height: String
    var weight: String
    var sex: BodySex?
    private let year: Int

    init(_ numbers: BodyNumbers, year: Int) {
        func text(_ field: BodyField) -> String { numbers[field].map { "\($0)" } ?? "" }
        (birthYear, height, weight) = (text(.birthYear), text(.height), text(.weight))
        sex = numbers[.sex].flatMap(BodySex.init(rawValue:))
        self.year = year
    }

    /// Only those that can be true.
    var numbers: BodyNumbers {
        let typed: [BodyField: Int?] = [.birthYear: Int(birthYear), .height: Int(height), .weight: Int(weight), .sex: sex?.rawValue]
        return typed.compactMapValues { $0 }.filter { $0.key.accepts($0.value, year: year) }
    }

    /// Silent while a number is still being typed.
    var problem: String? {
        let known = numbers
        if birthYear.count >= 4, known[.birthYear] == nil { return "Năm sinh này chưa đúng. Ví dụ: 1990." }
        if height.count >= 3, known[.height] == nil { return "Chiều cao này chưa đúng. Ví dụ: 170." }
        if weight.count >= 3, known[.weight] == nil { return "Cân nặng này chưa đúng. Ví dụ: 65." }
        return nil
    }
}

extension BodySex {
    var title: String {
        switch self {
        case .female: return "Nữ"
        case .male: return "Nam"
        case .other: return "Khác"
        }
    }
}

extension BodyField {
    var title: String {
        switch self {
        case .birthYear: return "Năm sinh"
        case .sex: return "Giới tính"
        case .height: return "Chiều cao"
        case .weight: return "Cân nặng"
        }
    }

    func text(_ value: Int) -> String {
        switch self {
        case .birthYear: return "\(value)"
        case .sex: return BodySex(rawValue: value)?.title ?? "–"
        case .height: return "\(value) cm"
        case .weight: return "\(value) kg"
        }
    }
}

extension BodyRecord.Difference {
    var text: String { "\(field.title): \(field.text(mine)) → \(field.text(health))" }
}
