import SwiftUI
import TennisCore

/// What the trial will cost, said before anything is filled in.
@MainActor
struct TrialPlanCard: View {
    @Binding var draft: TrialDraft
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Card("Cần bao nhiêu?") {
            costs
            Text("Chia ra nhiều buổi được.").font(.subheadline).foregroundStyle(Palette.faint)
            Stepper("\(draft.blocksPerArm) lượt mỗi cách", value: $draft.blocksPerArm, in: TennisConfig.trialMinBlocks...30)
            Stepper("\(draft.strokesPerBlock) cú mỗi lượt", value: $draft.strokesPerBlock, in: 5...20)
        } trailing: {
            MoreText(["\(TennisConfig.trialMinBlocks) lượt mỗi cách là mức ít nhất để thấy được khác biệt lớn, như từ 60% lên 80%. Khác biệt nhỏ hơn cần nhiều lượt hơn.",
                      TrialDraft.pace,
                      "Trước lượt đầu mỗi buổi, hãy khởi động khoảng 10 phút. Những cú ấy không tính."], title: "Vì sao")
                // The taller tap area must not push the title down.
                .padding(.vertical, -Space.m)
        }
    }

    private var costs: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.s)) : AnyLayout(HStackLayout(spacing: Space.m))
        return layout {
            cost("\(draft.blocks)", "lượt")
            cost("\(draft.strokes)", "cú")
            cost("~\(draft.minutes)", "phút")
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(draft.blocks) lượt, \(draft.strokes) cú, chừng \(draft.minutes) phút")
    }

    private func cost(_ value: String, _ unit: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(value).font(.title.bold().monospacedDigit()).contentTransition(.numericText())
            Text(unit).font(.subheadline).foregroundStyle(Palette.faint)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
