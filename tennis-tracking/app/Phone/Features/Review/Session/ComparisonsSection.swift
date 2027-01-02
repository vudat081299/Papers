import SwiftUI
import TennisCore

/// This session next to the player's own earlier ones of the same drill.
@MainActor
struct ComparisonsSection: View {
    /// `nil` while they are worked out; empty when the drill has no name.
    let comparisons: [SessionComparison]?
    /// `nil` when the session cannot be named here.
    var onNameDrill: (() -> Void)?

    var body: some View {
        if let comparisons {
            let drawn = comparisons.filter { !$0.earlier.isEmpty }
            if comparisons.isEmpty {
                if let onNameDrill {
                    PagePart(Self.title, remark: "App chỉ so các buổi cùng một bài tập, vì đổi bài thì con số cũng đổi.") {
                        Button("Đặt tên bài tập", action: onNameDrill).buttonStyle(.secondary)
                    }
                }
            } else if drawn.isEmpty {
                PagePart(Self.title, remark: "Chưa có buổi trước cùng bài đủ \(TennisConfig.unusualMinStrokes) cú để so.") {}
            } else {
                ForEach(drawn) { ComparisonPart(comparison: $0) }
            }
        } else {
            PagePart(Self.title) { ProgressView().frame(maxWidth: .infinity) }
        }
    }

    private static let title = "So với các buổi trước"
}
