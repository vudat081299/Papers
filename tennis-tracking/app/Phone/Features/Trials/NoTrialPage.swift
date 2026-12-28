import SwiftUI
import TennisCore

/// Before the first trial: what one is.
@MainActor
struct NoTrialPage: View {
    private static let example = TrialPlan.make(blocksPerArm: TennisConfig.trialMinBlocks, seed: 7)

    var body: some View {
        HeroPage {
            VStack(alignment: .leading, spacing: Space.l) {
                HeroTitle("Sửa một điều", "Đổi cách đánh có đỡ hỏng không?")
                ring.frame(maxWidth: 181).frame(maxWidth: .infinity)
            }
            .padding(.horizontal, Space.page)
            .padding(.top, Space.xs)
        } compact: {
            HeroStrip("Sửa một điều", "Đổi cách đánh có đỡ hỏng không?")
        } content: {
            VStack(alignment: .leading, spacing: Space.l) {
                step("arrow.triangle.branch", "Đổi đúng một điều", "Ví dụ: đánh bóng cao và sâu hơn")
                step("shuffle", "App bốc thăm từng lượt", "Lượt cách cũ, lượt cách mới xen nhau, để may rủi chia đều")
                step("checkmark", "Đếm bóng vào sân", "Đủ \(Self.example.count) lượt thì app cho biết hai cách khác nhau không")
                NavigationLink("Tạo phiên thử") { TrialEditor() }.buttonStyle(.primary)
            }
        }
    }

    private var ring: some View {
        ZStack {
            SegmentRing(segments: Self.example.map { .init(color: ($0 == "new" ? Palette.nightJade : Palette.onNight).opacity(0.32)) })
            Text("Chưa có\nphiên nào").font(.title2.bold()).multilineTextAlignment(.center).dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        }
    }

    private func step(_ symbol: String, _ title: String, _ detail: String) -> some View {
        StepRow(title, detail) {
            Image(systemName: symbol).font(.title2.weight(.semibold)).foregroundStyle(Palette.onNight)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background { NightGround() }
        }
    }
}
