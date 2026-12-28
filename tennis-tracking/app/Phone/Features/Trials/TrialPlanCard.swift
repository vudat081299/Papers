import SwiftUI
import TennisCore

/// What the trial will cost, said before anything is filled in.
@MainActor
struct TrialPlanCard: View {
    @Binding var draft: TrialDraft

    var body: some View {
        CardFrame("Cần bao nhiêu?") {
            StatPart([Stat(name: "Lượt", value: "\(draft.blocks)"), Stat(name: "Cú", value: "\(draft.strokes)"), Stat(name: "Chừng", value: "\(draft.minutes)", unit: "phút")])
            CardPart {
                Text("Chia ra nhiều buổi được.").font(.subheadline).foregroundStyle(Palette.faint)
                CountStepper("\(draft.blocksPerArm) lượt mỗi cách", value: $draft.blocksPerArm, in: TennisConfig.trialMinBlocks...30)
                CountStepper("\(draft.strokesPerBlock) cú mỗi lượt", value: $draft.strokesPerBlock, in: 5...20)
            }
        } trailing: {
            MoreText(["\(TennisConfig.trialMinBlocks) lượt mỗi cách là mức ít nhất để thấy được khác biệt lớn, như từ 60% lên 80%. Khác biệt nhỏ hơn cần nhiều lượt hơn.",
                      TrialDraft.pace,
                      "Trước lượt đầu mỗi buổi, hãy khởi động khoảng 10 phút. Những cú ấy không tính."], title: "Vì sao")
        }
    }
}
