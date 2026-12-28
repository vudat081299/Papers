import SwiftUI
import TennisCore

@MainActor
struct TrialEditor: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var draft: TrialDraft

    init(_ draft: TrialDraft = TrialDraft()) { _draft = State(initialValue: draft) }

    var body: some View {
        Form {
            Section {
                ForEach(Trial.Change.allCases, id: \.self) { kind in
                    Button { draft.change = kind } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(kind.title).foregroundStyle(Color.primary)
                                Text(kind.detail).font(.footnote).foregroundStyle(Color.secondary)
                            }
                            Spacer()
                            if draft.change == kind { Image(systemName: "checkmark").foregroundStyle(Color.accentColor) }
                        }
                        .frame(minHeight: Theme.minTouch)
                        .contentShape(Rectangle())
                    }
                    .accessibilityAddTraits(draft.change == kind ? .isSelected : [])
                }
            } header: {
                Text("Đổi chiến thuật hay đổi kỹ thuật?")
            } footer: {
                if draft.change == .technique {
                    Text("Kỹ thuật mới thường làm bạn đánh kém đi lúc đầu. Hãy tập 3–4 tuần cho quen rồi mới thử nghiệm; thử ngay thì cách mới dễ bị chấm oan. Tạo sẵn ở đây rồi để đó cũng được.")
                }
            }
            if draft.change != nil { details }
        }
        .navigationTitle("Phiên thử nghiệm mới")
        .navigationBarTitleDisplayMode(.inline)
    }

    @ViewBuilder private var details: some View {
        Section("Tên") { TextField("Ví dụ: đánh chéo sân khi bị ép", text: $draft.name) }
        Section {
            TextField("Cách cũ, ví dụ: đánh như thường lệ", text: $draft.oldWay, axis: .vertical)
            TextField("Cách mới, ví dụ: đánh bóng cao và sâu hơn", text: $draft.newWay, axis: .vertical)
        } header: {
            Text("So hai cách")
        } footer: {
            Text("Chỉ đổi một thứ. Đổi nhiều thứ cùng lúc thì không biết thứ nào có tác dụng. \(TrialAnswer.countsOnlyIn) Hãy đánh hai cách với cùng một lực.")
        }
        Section {
            Stepper("\(draft.blocksPerArm) lượt mỗi cách", value: $draft.blocksPerArm, in: TennisConfig.trialMinBlocks...30)
            Stepper("\(draft.strokesPerBlock) cú mỗi lượt", value: $draft.strokesPerBlock, in: 5...20)
        } footer: {
            Text("Tổng cộng \(draft.strokes) cú, chia ra nhiều buổi được. \(TennisConfig.trialMinBlocks) lượt mỗi cách là mức ít nhất để thấy được khác biệt lớn, như từ 60% lên 80%. Trước lượt đầu mỗi buổi, hãy khởi động khoảng 10 phút; những cú ấy không tính.")
        }
        Section {
            Button("Bốc thăm thứ tự và tạo") {
                Task {
                    await app.save(draft.draw())
                    dismiss()
                }
            }
            .frame(maxWidth: .infinity, minHeight: Theme.minTouch)
            .disabled(!draft.isComplete || nameIsTaken)
        } footer: {
            Text(nameIsTaken ? "Tên này đã có. Hãy đặt tên khác." : "Thứ tự được bốc một lần và không đổi. Kết quả chỉ hiện khi xong mọi lượt, để không dừng lại đúng lúc may mắn.")
        }
    }

    private var nameIsTaken: Bool { draft.nameIsTaken(in: app.trials) }
}
