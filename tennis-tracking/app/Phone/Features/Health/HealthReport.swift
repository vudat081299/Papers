import Foundation
import TennisCore

/// How far back the page looks.
enum HealthSpan: CaseIterable, Sendable {
    case session, week, month

    var title: String {
        switch self {
        case .session: return "Buổi"
        case .week: return "7 ngày"
        case .month: return "30 ngày"
        }
    }

    /// `nil`: a single session.
    var days: Int? {
        switch self {
        case .session: return nil
        case .week: return 7
        case .month: return 30
        }
    }

    /// Counted back from now, not by the weeks of the calendar.
    func start(before now: Date) -> Date? { days.map { now.addingTimeInterval(-86_400 * Double($0)) } }
}

/// The effort in words. A number nobody measured is a dash with its reason, never a zero.
struct HealthReport: Equatable, Sendable {
    struct Line: Equatable, Sendable {
        var value = HealthReport.dash
        var note: String?
    }

    struct Zone: Equatable, Sendable, Identifiable {
        /// 0: below the first zone.
        let id: Int
        /// The lowest heart rate in it.
        let from: Int?
        let seconds: Double
        var title: String { id == 0 ? "Dưới vùng 1" : "Vùng \(id)" }
    }

    static let dash = "–"

    var title: String
    var played = Line()
    var energy = Line()
    var meanHeart = dash
    var highestHeart = dash
    var heartNote: String?
    /// Empty without a heart rate or a highest one.
    var zones: [Zone] = []
    /// There is a heart rate, and only the player's highest one is missing.
    var needsHeartMax = false
    var watchDistance = Line()
    var filmDistance = Line()

    /// Before anything is counted: every number has its place already.
    init(waiting title: String) { self.title = title }

    /// `day`: what the single session is called.
    init(_ sessions: [SessionHealth], span: HealthSpan, day: String, hrMax: Int?) {
        let total = SessionHealth.total(sessions)
        let numbers = total.numbers
        // A session that cannot be read still has a reason for every dash.
        let all = span == .session ? 1 : total.sessions
        func line(_ value: String?, in count: Int, missing: String, _ remark: String? = nil) -> Line {
            Line(value: value ?? Self.dash, note: [remark, Self.coverage(count, of: all, span, missing: missing)].compactMap { $0 }.joined(separator: " ").nonEmpty)
        }
        title = span.days.map { "\($0) ngày qua, " + (sessions.isEmpty ? "chưa có buổi nào" : "\(sessions.count) buổi") } ?? day
        played = line(numbers.playedS.map(Format.spokenDuration), in: total.played, missing: "Buổi này chưa có giờ ghi.")
        energy = line(numbers.energyKcal.map { Format.count($0) + " kcal" }, in: total.energy, missing: Self.noWatch)
        if let mean = numbers.bpmMean { meanHeart = Format.number(mean.rounded()) }
        if let highest = numbers.bpmMax { highestHeart = "\(highest)" }
        heartNote = Self.coverage(total.heart, of: all, span, missing: Self.noWatch)
        if let seconds = numbers.zonesS, let hrMax {
            zones = seconds.enumerated().map { Zone(id: $0.offset, from: $0.offset == 0 ? nil : ((($0.offset + 4) * hrMax) + 9) / 10, seconds: $0.element) }
        }
        needsHeartMax = numbers.bpmMean != nil && hrMax == nil
        watchDistance = line(numbers.watchM.map { Self.distance(Double($0)) }, in: total.watch, missing: Self.noWatch)
        filmDistance = line(numbers.videoM.map(Self.distance), in: total.video, missing: "Chưa có chỗ đứng từ video.",
                            numbers.videoSeenS.map { "Thấy bạn trong \(Format.exactDuration($0))." })
    }

    private static let noWatch = "Không có số từ Watch."

    /// How many of the sessions have the number; `nil` when all do.
    private static func coverage(_ count: Int, of all: Int, _ span: HealthSpan, missing: String) -> String? {
        guard count < all else { return nil }
        if span == .session { return missing }
        return count == 0 ? "Không buổi nào có số này." : "Từ \(count) trong \(all) buổi."
    }

    static func distance(_ metres: Double) -> String {
        let whole = metres.rounded()
        return whole < 1000 ? Format.number(whole) + " m" : Format.number((whole / 100).rounded() / 10, digits: 1) + " km"
    }

    static let method = [
        "Thời gian chơi là lúc Watch ghi, trừ những đoạn mất số đo. Buổi không có Watch thì tính theo video, trừ lúc bạn tạm dừng.",
        "Năng lượng do Watch ước tính, không phải đo trực tiếp.",
        "Vùng nhịp tim tính theo phần trăm của nhịp tim tối đa: vùng 1 từ 50%, vùng 2 từ 60%, vùng 3 từ 70%, vùng 4 từ 80%, vùng 5 từ 90%. Mọi buổi dùng số đang có trong Cài đặt.",
        "Quãng đường theo Watch tính cả buổi. Quãng đường theo video chỉ cộng những lúc app thấy bạn trong hình. Hai cách đo khác nhau nên app không cộng chúng lại.",
        "Dấu – là không có số, không phải bằng 0. Thường vì buổi ghi bằng bản app cũ, không có Watch, hoặc bạn chưa cho app đọc số ấy trong Sức khoẻ.",
    ]
}

private extension String {
    var nonEmpty: String? { isEmpty ? nil : self }
}
