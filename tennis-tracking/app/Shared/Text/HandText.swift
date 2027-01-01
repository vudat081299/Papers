import TennisCore

/// Said in both apps, before play, during play and in the review.
enum HandText {
    static let otherWrist = "Watch không ở tay cầm vợt: app vẫn tìm ra phần lớn cú, nhưng không có tốc độ vung và không phân biệt được vô-lê."
    static let noSwingSpeed = "Watch không đeo ở tay cầm vợt, nên buổi này không có tốc độ vung."
}

extension Hand {
    /// Follows the word "tay".
    var title: String { self == .right ? "phải" : "trái" }
    var other: Hand { self == .right ? .left : .right }
}
