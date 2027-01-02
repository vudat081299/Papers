import Foundation
import TennisCore

/// One number about a stroke and how it stands to what is usual for the player.
struct StrokeFact: Identifiable, Equatable, Sendable {
    let name: String
    let value: String
    var unit = ""
    var remark = ""
    /// `nil` when there is nothing to compare with.
    var usual: UsualRange.Picture?
    var id: String { name }
}

/// What is known about one stroke besides its kind and result, next to the other strokes of its kind in the session.
struct StrokeFacts: Equatable, Sendable {
    let facts: [StrokeFact]
    /// What the bands mean, or what is missing for them.
    let legend: String

    /// `peers`: the strokes whose wrist goes the same way; only the speed of the swing depends on that. `nil` when it is not known: then all of the kind.
    /// `isReadOnly`: nothing is judged or named on this phone.
    init(_ item: StrokeItem, among items: [StrokeItem], peers: Set<String>? = nil, isReadOnly: Bool = false) {
        let isNamed = item.kind != .none && item.kind != .unknown
        let alike = isNamed ? items.filter { $0.kind == item.kind } : []
        let swungAlike = peers.map { peers in alike.filter { peers.contains($0.id) } } ?? alike
        facts = [Self.run(item, alike, isHidden: item.outcome == nil && !isReadOnly), Self.place(item, alike), Self.swing(item, swungAlike),
                 Self.heart(item, alike, isMeasured: items.contains { $0.bpm != nil })].compactMap { $0 }
        legend = Self.legend(item.kind, hasBand: facts.contains { $0.usual != nil }, count: alike.count, hasPeers: peers.map { $0.count < alike.count } ?? false, isReadOnly: isReadOnly)
    }

    /// `isHidden`: knowing it beforehand would colour the judgement of a doubtful ball.
    private static func run(_ item: StrokeItem, _ alike: [StrokeItem], isHidden: Bool) -> StrokeFact? {
        let name = "Tốc độ chạy"
        guard item.depth != nil, item.kind != .none else { return nil }
        guard !isHidden else { return StrokeFact(name: name, value: "?", remark: "hiện sau khi chấm") }
        guard !item.isFar, let speed = item.runMPS else { return StrokeFact(name: name, value: "–", remark: item.isFar ? "nửa sân xa, không đo được" : "không đo được") }
        return compared(name, speed, Format.number(speed, digits: 1), "m/s", with: alike.filter { !$0.isFar }.compactMap(\.runMPS),
                        below: "chậm hơn hay gặp", above: "nhanh hơn hay gặp")
    }

    private static func place(_ item: StrokeItem, _ alike: [StrokeItem]) -> StrokeFact {
        guard let depth = item.depth else { return StrokeFact(name: "Chỗ đứng", value: "–", remark: "không thấy trong hình") }
        return compared(depth <= 0 ? "Trong sân" : "Sau vạch cuối", depth, Format.number(abs(depth), digits: 1), "m", with: alike.compactMap(\.depth),
                        below: "gần lưới hơn hay gặp", above: "lùi xa hơn hay gặp")
    }

    /// `nil` when the Watch was on the other wrist.
    private static func swing(_ item: StrokeItem, _ alike: [StrokeItem]) -> StrokeFact? {
        guard item.kind != .none, let speed = item.peakDPS else { return nil }
        return compared("Tốc độ vung", speed, Format.number(speed), "°/s", with: alike.compactMap(\.peakDPS),
                        below: "chậm hơn hay gặp", above: "nhanh hơn hay gặp")
    }

    /// `nil` when the session has no heart rate at all.
    private static func heart(_ item: StrokeItem, _ alike: [StrokeItem], isMeasured: Bool) -> StrokeFact? {
        guard isMeasured, item.kind != .none else { return nil }
        guard let bpm = item.bpm else { return StrokeFact(name: "Nhịp tim", value: "–", remark: "không có số đo lúc này") }
        return compared("Nhịp tim", Double(bpm), "\(bpm)", "/phút", with: alike.compactMap { $0.bpm.map(Double.init) },
                        below: "thấp hơn hay gặp", above: "cao hơn hay gặp")
    }

    private static func compared(_ name: String, _ value: Double, _ text: String, _ unit: String, with others: [Double],
                                 below: String, above: String) -> StrokeFact {
        guard let range = UsualRange(others) else { return StrokeFact(name: name, value: text, unit: unit) }
        let remark: String
        switch range.place(of: value) {
        case .below: remark = below
        case .inside: remark = "như hay gặp"
        case .above: remark = above
        }
        return StrokeFact(name: name, value: text, unit: unit, remark: remark, usual: range.picture(of: value))
    }

    private static func legend(_ kind: StrokeKind, hasBand: Bool, count: Int, hasPeers: Bool, isReadOnly: Bool) -> String {
        if kind == .none { return "" }
        if kind == .unknown { return isReadOnly ? CopyWords.unnamedStroke : "Chọn loại cú để so với các cú cùng loại." }
        let name = kind.title.lowercased()
        if hasBand {
            return "Vệt đậm: một nửa số cú \(name) của bạn trong buổi này\(hasPeers ? "; tốc độ vung chỉ tính các cú cùng kiểu" : ""). "
                + "Khác hay gặp chưa chắc là lý do hỏng."
        }
        return "Cần \(TennisConfig.swingMinStrokes) cú \(name) trong buổi để biết thế nào là hay gặp. Buổi này có \(count)."
    }
}

extension StrokeItem {
    /// Who named the stroke, so that a guess is never taken for a fact.
    var namedBy: String {
        if isAdded { return "bạn đã thêm" }
        if isCorrected { return kind == .none ? "bạn đã bỏ" : "bạn đã chọn loại" }
        return kind == .unknown ? "app chưa chắc loại" : "app đoán loại"
    }
}
