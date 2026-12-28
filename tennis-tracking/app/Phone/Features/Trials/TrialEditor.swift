import SwiftUI
import TennisCore

@MainActor
struct TrialEditor: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State var name = ""
    @State var oldWay = ""
    @State var newWay = ""
    @State private var change: Trial.Change?
    @State private var blocks = TennisConfig.trialMinBlocks
    @State private var strokes = TennisConfig.trialBlockStrokes

    var body: some View {
        Form {
            Section {
                ForEach(Trial.Change.allCases, id: \.self) { kind in
                    Button { change = kind } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(kind.title).foregroundStyle(Color.primary)
                                Text(kind.detail).font(.footnote).foregroundStyle(Color.secondary)
                            }
                            Spacer()
                            if change == kind { Image(systemName: "checkmark").foregroundStyle(Color.accentColor) }
                        }
                        .frame(minHeight: Theme.minTouch)
                        .contentShape(Rectangle())
                    }
                    .accessibilityAddTraits(change == kind ? .isSelected : [])
                }
            } header: {
                Text("Đổi chiến thuật hay đổi kỹ thuật?")
            } footer: {
                if change == .technique {
                    Text("Kỹ thuật mới thường làm bạn đánh kém đi lúc đầu. Hãy tập 3–4 tuần cho quen rồi mới thử nghiệm; thử ngay thì cách mới dễ bị chấm oan. Tạo sẵn ở đây rồi để đó cũng được.")
                }
            }
            if change != nil { details }
        }
        .navigationTitle("Phiên thử nghiệm mới")
        .navigationBarTitleDisplayMode(.inline)
    }

    @ViewBuilder private var details: some View {
        Section("Tên") { TextField("Ví dụ: đánh chéo sân khi bị ép", text: $name) }
        Section {
            TextField("Cách cũ, ví dụ: đánh như thường lệ", text: $oldWay, axis: .vertical)
            TextField("Cách mới, ví dụ: đánh bóng cao và sâu hơn", text: $newWay, axis: .vertical)
        } header: {
            Text("So hai cách")
        } footer: {
            Text("Chỉ đổi một thứ. Đổi nhiều thứ cùng lúc thì không biết thứ nào có tác dụng. \(TrialAnswer.countsOnlyIn) Hãy đánh hai cách với cùng một lực.")
        }
        Section {
            Stepper("\(blocks) lượt mỗi cách", value: $blocks, in: TennisConfig.trialMinBlocks...30)
            Stepper("\(strokes) cú mỗi lượt", value: $strokes, in: 5...20)
        } footer: {
            Text("Tổng cộng \(blocks * 2 * strokes) cú, chia ra nhiều buổi được. \(TennisConfig.trialMinBlocks) lượt mỗi cách là mức ít nhất để thấy được khác biệt lớn, như từ 60% lên 80%. Trước lượt đầu mỗi buổi, hãy khởi động khoảng 10 phút; những cú ấy không tính.")
        }
        Section {
            Button("Bốc thăm thứ tự và tạo") {
                let trial = Trial.draw(name: trimmed(name), oldWay: trimmed(oldWay), newWay: trimmed(newWay), blocksPerArm: blocks, strokesPerBlock: strokes, change: change)
                Task {
                    await app.save(trial)
                    dismiss()
                }
            }
            .frame(maxWidth: .infinity, minHeight: Theme.minTouch)
            .disabled([name, oldWay, newWay].contains { trimmed($0).isEmpty } || nameIsTaken)
        } footer: {
            Text(nameIsTaken ? "Tên này đã có. Hãy đặt tên khác." : "Thứ tự được bốc một lần và không đổi. Kết quả chỉ hiện khi xong mọi lượt, để không dừng lại đúng lúc may mắn.")
        }
    }

    /// Blocks carry the trial's name, and the Mac groups them by it.
    private var nameIsTaken: Bool { app.trials.contains { $0.name.compare(trimmed(name), options: .caseInsensitive) == .orderedSame } }

    private func trimmed(_ text: String) -> String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
}
