import Foundation

/// What is known about one stroke besides its kind: a value and what it means.
struct StrokeFact: Identifiable, Equatable, Sendable {
    var value: String
    var meaning: String
    var id: String { meaning }

    static func all(_ item: StrokeItem) -> [StrokeFact] {
        let time = StrokeFact(value: Format.clock(item.minute * 60), meaning: "Phút trong buổi")
        // Without a place there is no running speed either.
        return item.depth == nil || item.kind == .none ? [time, place(item)] : [time, place(item), run(item)]
    }

    private static func place(_ item: StrokeItem) -> StrokeFact {
        guard let depth = item.depth else { return StrokeFact(value: "–", meaning: "Không thấy chỗ đứng") }
        return StrokeFact(value: Format.metres(abs(depth)), meaning: depth <= 0 ? "Trong sân" : "Sau vạch cuối")
    }

    /// Knowing it beforehand would colour the judgement of a doubtful ball.
    private static func run(_ item: StrokeItem) -> StrokeFact {
        guard item.outcome != nil else { return StrokeFact(value: "?", meaning: "Tốc độ chạy, hiện sau khi ghi") }
        guard !item.isFar else { return StrokeFact(value: "–", meaning: "Nửa sân xa, không đo được tốc độ chạy") }
        return StrokeFact(value: item.runMPS.map { Format.number($0, digits: 1) + " m/s" } ?? "–", meaning: "Chạy trước cú")
    }
}

extension StrokeItem {
    /// Who named the stroke, so that a guess is never taken for a fact.
    var namedBy: String {
        if isAdded { return "Bạn đã thêm" }
        if isCorrected { return kind == .none ? "Bạn đã bỏ" : "Bạn đã chọn loại" }
        return kind == .unknown ? "App chưa chắc loại" : "App đoán loại"
    }
}

/// How to judge a stroke. The same words wherever results are recorded.
enum OutcomeRules {
    static let short = "Vào: bóng nảy trong sân đơn, chạm vạch cũng tính"

    static let paragraphs = [
        "Vào là bóng qua lưới và nảy trong sân đơn; chạm vạch là vào. Đánh đôi cũng tính theo sân đơn, để buổi nào cũng so được với nhau.",
        "Lưới là bóng vướng lưới. Ngoài là bóng nảy ngoài sân đơn.",
        "Bóng ở vạch xa rất nhỏ: chụm hai ngón hoặc chạm hai lần để phóng to, bấm 1× để xem chậm, bấm nút khung hình để đi từng hình.",
        "Hãy ghi mọi cú, kể cả cú khó nhìn. Chỉ ghi những cú dễ nhìn thì tỷ lệ hỏng không còn đúng với cả buổi. Xem kỹ rồi vẫn không thấy thì mới chọn Không rõ.",
    ]
}
