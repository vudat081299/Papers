import TennisCore

/// The lines marked last, to be looked at on a picture of now.
struct OldLines: Equatable, Sendable {
    let record: CalibrationRecord
    /// "2 ngày trước"
    let age: String
    let verdict: CameraShift.Verdict

    /// Another light can keep the pictures from telling; then the player's eyes decide.
    var mayStillFit: Bool { verdict != .moved }

    var remark: (severity: Severity, text: String) {
        switch verdict {
        case .still: return (.good, "Máy có vẻ vẫn ở chỗ cũ. Vạch vàng trùng hết với vạch thật thì bấm Vẫn khớp.")
        case .moved: return (.warning, "Máy không còn ở đúng chỗ cũ. Chỉnh lại thì bắt đầu từ các điểm cũ.")
        case .unsure: return (.info, "App không so được với hình lần trước. Bạn nhìn giúp: vạch vàng có trùng hết với vạch thật không?")
        }
    }
}
