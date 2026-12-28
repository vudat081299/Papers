import Foundation

/// What is known about one stroke besides its kind.
enum StrokeFacts {
    static func all(_ item: StrokeItem) -> [Stat] {
        let time = Stat(name: "Trong buổi", value: Format.clock(item.minute * 60))
        // Without a place there is no running speed either.
        return item.depth == nil || item.kind == .none ? [time, place(item)] : [time, place(item), run(item)]
    }

    private static func place(_ item: StrokeItem) -> Stat {
        guard let depth = item.depth else { return Stat(name: "Chỗ đứng", value: "–", note: "không thấy") }
        return Stat(name: depth <= 0 ? "Trong sân" : "Sau vạch cuối", value: Format.number(abs(depth), digits: 1), unit: "m")
    }

    /// Knowing it beforehand would colour the judgement of a doubtful ball.
    private static func run(_ item: StrokeItem) -> Stat {
        guard item.outcome != nil else { return Stat(name: "Tốc độ chạy", value: "?", note: "hiện sau khi ghi") }
        guard !item.isFar else { return Stat(name: "Tốc độ chạy", value: "–", note: "nửa sân xa, không đo được") }
        return item.runMPS.map { Stat(name: "Tốc độ chạy", value: Format.number($0, digits: 1), unit: "m/s") } ?? Stat(name: "Tốc độ chạy", value: "–")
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
