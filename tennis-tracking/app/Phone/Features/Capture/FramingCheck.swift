import CoreImage
import Foundation

/// Is the player big enough and fully in the picture? (feature P1)
struct FramingCheck: Sendable {
    /// Apple's advice for body models: at least a third of the picture's height.
    static let recommendedHeight = 1.0 / 3

    /// Heights of the people found, as shares of the picture, tallest first.
    var heights: [Double]
    var feetCut: Bool

    static func run(_ snapshot: Snapshot) throws -> FramingCheck {
        let image = CIImage(cgImage: snapshot.image)
        let size = image.extent.size
        let people = try PersonDetector().detect(in: image, regions: PersonDetector.everywhere(size)).sorted { $0.height > $1.height }
        return FramingCheck(heights: people.map { Double($0.height / size.height) },
                            feetCut: people.first.map { $0.maxY > size.height * 0.99 } ?? false)
    }

    var isGood: Bool { !feetCut && (heights.first ?? 0) >= Self.recommendedHeight }

    var message: String {
        guard let tallest = heights.first else {
            return "Chưa thấy ai trong hình. Hãy nhờ người chơi đứng ở vạch cuối gần máy rồi kiểm tra lại."
        }
        if feetCut { return "Chân người chơi bị cắt khỏi hình. Hãy lùi máy ra sau hoặc chếch máy xuống." }
        let share = Int((tallest * 100).rounded())
        if tallest < Self.recommendedHeight {
            return "Người chơi chỉ cao \(share)% khung hình. App vẫn tìm được bằng cách phóng to, nhưng đặt máy gần hơn sẽ chắc hơn."
        }
        return "Tốt: người chơi cao \(share)% khung hình và thấy đủ chân."
    }
}
