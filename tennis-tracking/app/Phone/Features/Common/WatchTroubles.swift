import TennisCore

/// What the Watch says is wrong with itself. Its own screen has room for two words, so the sentence and the way out are here.
struct WatchTroubles: Equatable, Sendable {
    struct Item: Identifiable, Equatable, Sendable {
        let title: String
        /// What it means and what to do.
        let remedy: String
        /// It spoils the recording. The others wait until the player asks.
        var isUrgent = false
        var id: String { title }
    }

    /// Worst first.
    private(set) var items: [Item] = []

    /// `status`: the last one, only while it is fresh.
    init(_ status: WatchStatus? = nil, isOnWrongWrist: Bool = false) {
        if let status {
            items = status.troubles.map { Item(title: Self.title($0, status), remedy: Self.remedy($0), isUrgent: $0.isUrgent) }
        }
        if isOnWrongWrist { items.append(Item(title: "Watch khác tay cầm vợt", remedy: HandText.otherWrist + " " + HandText.howToChange)) }
    }

    /// Said without being asked, even on a dark screen.
    var urgent: String? { items.first(where: \.isUrgent)?.title }
    var advice: [String] { items.map { $0.title + ". " + $0.remedy } }

    private static func title(_ trouble: WatchTrouble, _ status: WatchStatus) -> String {
        switch trouble {
        case .noSamples: return "Watch không đo được"
        case .batteryLow: return status.battery >= 0 ? "Watch còn \(Format.percent(status.battery)) pin" : "Watch sắp hết pin"
        case .storageLow: return "Watch sắp hết bộ nhớ"
        case .slowSamples: return "Watch đo thiếu, \(Format.number(status.rateHz)) trên \(Format.number(TennisConfig.sampleRate)) mẫu/giây"
        case .gaps:
            guard let gaps = status.gaps else { return "Watch có lúc không đo được" }
            return "Watch có \(gaps.count) đoạn không đo được, tổng \(Format.number(gaps.seconds, digits: 1)) giây"
        }
    }

    private static func remedy(_ trouble: WatchTrouble) -> String {
        switch trouble {
        case .noSamples: return "Nửa phút nữa vẫn báo thì bấm Stop rồi Start lại."
        case .batteryLow: return "Nên sạc trước khi chơi. Hết pin thì Watch ngừng ghi, phần đã ghi vẫn còn."
        case .storageLow: return "Xoá bớt buổi đã gửi hoặc app khác trên Watch."
        case .slowSamples, .gaps: return "Các cú trong đoạn thiếu có thể không được tìm ra."
        }
    }
}
