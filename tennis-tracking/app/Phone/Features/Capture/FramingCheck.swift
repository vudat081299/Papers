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

    static let request = "Nhờ người chơi đứng giữa vạch cuối phía bạn rồi kiểm tra."

    var message: String {
        guard let tallest = heights.first else { return "Chưa thấy ai trong hình. " + Self.request }
        if feetCut { return "Chân người chơi bị cắt khỏi hình. \(place == .corner ? "Lùi máy ra sau hoặc chếch" : "Chếch") máy xuống." }
        guard isGood else {
            return "Người chơi hơi nhỏ: cao \(Format.percent(tallest)) khung hình, nên từ \(Format.percent(least)). Đặt máy gần hơn\(lens == .ultraWide && place == .net ? ", hoặc dùng 1×" : "")."
        }
        return "Tốt: thấy đủ người chơi từ đầu tới chân."
    }
}
