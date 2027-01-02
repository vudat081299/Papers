import Foundation
import TennisCore

/// A stroke about which this phone and the web page say different things: what holds now, and the other value.
struct StrokeClash: Equatable, Sendable {
    let clash: EditMerge.Clash
    let text: String

    static let title = "Máy này và web ghi khác nhau"

    /// `end`: when the session was over. A time before it is not when the player decided, only a stand-in for it (see `RowMerge`).
    init(_ clash: EditMerge.Clash, end: Date, now: Date = Date()) {
        self.clash = clash
        let isResult = clash.field == StrokeEdit.Field.outcome
        func side(isWeb: Bool) -> String {
            let time = Date(timeIntervalSince1970: isWeb ? clash.webAt : clash.hereAt)
            let value = Self.name(isWeb ? clash.web : clash.here, isResult: isResult)
            guard time >= end else { return value + (isWeb ? ", theo bản trên web" : ", trên máy này") }
            return "\(value), \(isWeb ? "sửa trên web" : isResult ? "chấm trên máy này" : "chọn trên máy này") \(Self.moment(time, now: now))"
        }
        text = "Đang dùng: \(side(isWeb: clash.tookWeb)). Bản kia: \(side(isWeb: !clash.tookWeb))."
    }

    private static func name(_ value: String?, isResult: Bool) -> String {
        if isResult { return value.flatMap(ShotOutcome.init(rawValue:))?.title ?? "Chưa chấm" }
        return value.flatMap(StrokeKind.init(rawValue:))?.title ?? "Loại do app đoán"
    }

    private static func moment(_ time: Date, now: Date) -> String {
        (Calendar.current.isDate(time, inSameDayAs: now) ? "" : "ngày \(Format.shortDay(time)) ") + "lúc \(Format.time(time))"
    }
}

extension ReviewModel {
    /// The strokes that are still to be looked at, in the order of the session.
    var clashing: [String] {
        let ids = Set((bundle?.work.clashes ?? []).map(\.strokeID))
        return (items + rejected).filter { ids.contains($0.id) }.sorted { $0.tWatch < $1.tWatch }.map(\.id)
    }

    func clashes(of item: StrokeItem) -> [StrokeClash] {
        guard let bundle else { return [] }
        let end = (bundle.info.startedDate ?? .distantPast) + bundle.playedSeconds
        return bundle.work.clashes.filter { $0.strokeID == item.id }.map { StrokeClash($0, end: end) }
    }

    /// The player decides, and that is newer than both: it is saved as if it had been chosen on this phone. That also ends the clash.
    /// `keepsCurrent`: what the app uses now stays; otherwise the other value.
    func settle(_ clash: StrokeClash, keepsCurrent: Bool) async {
        let clash = clash.clash
        guard let item = item(clash.strokeID) else { return }
        let value = clash.tookWeb == keepsCurrent ? clash.web : clash.here
        if clash.field == StrokeEdit.Field.outcome {
            await setOutcome(value.flatMap(ShotOutcome.init(rawValue:)), for: item)
        } else {
            switch value.flatMap(StrokeKind.init(rawValue:)) {
            case StrokeKind.none?: await reject(item)
            case let kind?: await setKind(kind, for: [item])
            case nil: await useGuess(for: item)
            }
        }
    }
}
