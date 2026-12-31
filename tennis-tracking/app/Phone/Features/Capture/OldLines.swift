import TennisCore

/// The lines marked last, to be looked at on a picture of now.
struct OldLines: Equatable, Sendable {
    let record: CalibrationRecord
    /// "2 ngày trước"
    let age: String
    /// The two pictures compared.
    let verdict: CameraShift.Verdict
    /// The old lines against the paint in the picture of now.
    var check = CourtLineFinder.Check.unsure

    enum Offer { case keepFirst, correctFirst, correctOnly }

    /// Another light can keep the pictures from telling; then the player's eyes decide.
    var offer: Offer { verdict == .moved ? .correctOnly : check == .moved ? .correctFirst : .keepFirst }

    var remark: (severity: Severity, text: String) {
        switch (verdict, check) {
        case (.moved, _): return (.warning, "Máy không còn ở chỗ cũ.")
        case (_, .moved): return (.warning, "Vạch vàng có vẻ lệch khỏi vạch thật.")
        case (_, .fits): return (.good, "Vạch cũ có vẻ vẫn khớp.")
        case (.still, .unsure): return (.good, "Máy có vẻ vẫn ở chỗ cũ.")
        case (.unsure, .unsure): return (.info, "Xem vạch vàng có trùng vạch thật không.")
        }
    }
}
