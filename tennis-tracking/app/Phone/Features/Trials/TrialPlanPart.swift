import SwiftUI
import TennisCore

/// What the trial will cost, said before anything is filled in.
@MainActor
struct TrialPlanPart: View {
    @Binding var draft: TrialDraft

    var body: some View {
        PagePart("Cần bao nhiêu?", remark: "Chia ra nhiều buổi được.") {
            ChipFlow(spacing: Space.xl) {
                number(draft.blocks, "lượt")
                number(draft.strokes, "cú")
                number(draft.minutes, "phút, ước chừng")
            }
            CountStepper("\(draft.blocksPerArm) lượt mỗi cách", value: $draft.blocksPerArm, in: TennisConfig.trialMinBlocks...30)
            CountStepper("\(draft.strokesPerBlock) cú mỗi lượt", value: $draft.strokesPerBlock, in: 5...20)
        } trailing: {
            MoreText(["\(TennisConfig.trialMinBlocks) lượt mỗi cách là mức ít nhất để thấy được khác biệt lớn, như từ 60% lên 80%. Khác biệt nhỏ hơn cần nhiều lượt hơn.",
                      TrialDraft.pace,
                      "Trước lượt đầu mỗi buổi, hãy khởi động khoảng 10 phút. Những cú ấy không tính."], title: "Vì sao")
        }
    }

    private func number(_ value: Int, _ name: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("\(value)").font(.title.bold().monospacedDigit()).contentTransition(.numericText())
            Text(name).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
        }
        .accessibilityElement(children: .combine)
    }
}
