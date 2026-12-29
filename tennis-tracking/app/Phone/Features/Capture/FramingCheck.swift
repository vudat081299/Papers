import Foundation
import TennisCore

/// Is the player big enough and fully in the picture? (feature P1)
struct FramingCheck: Equatable, Sendable {
    /// Heights of the people found, as shares of the picture, tallest first.
    var heights: [Double]
    var feetCut: Bool
    let lens: CameraLens
    var place = CameraPlace.corner

    private var least: Double { CourtGuide.leastShare(lens, place) }
    var isGood: Bool { !feetCut && (heights.first ?? 0) >= least }

    static func request(_ place: CameraPlace) -> String { "Nhờ người chơi đứng giữa \(place.baseline) rồi kiểm tra." }

    var message: String {
        guard let tallest = heights.first else { return "Chưa thấy ai trong hình. " + Self.request(place) }
        if feetCut { return "Chân người chơi bị cắt khỏi hình. \(place == .corner ? "Lùi máy ra sau hoặc chếch" : "Chếch") máy xuống." }
        guard isGood else {
            return "Người chơi chỉ cao \(Format.percent(tallest)) khung hình; đứng giữa vạch cuối thì nên từ \(Format.percent(least)). App vẫn tìm được, nhưng đặt máy gần hơn sẽ chắc hơn."
        }
        return "Tốt: thấy đủ người chơi từ đầu tới chân."
    }
}
