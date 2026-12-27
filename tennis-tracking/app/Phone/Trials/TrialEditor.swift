import SwiftUI
import TennisCore

@MainActor
struct TrialEditor: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State var name = ""
    @State var oldWay = ""
    @State var newWay = ""
    @State private var blocks = TennisConfig.trialMinBlocks
    @State private var strokes = TennisConfig.trialBlockStrokes

    var body: some View {
        Form {
            Section("Tên") { TextField("Ví dụ: dừng lại trước khi đánh", text: $name) }
            Section {
                TextField("Cách cũ, ví dụ: đánh như thường lệ", text: $oldWay, axis: .vertical)
                TextField("Cách mới, ví dụ: dừng hẳn rồi mới đánh", text: $newWay, axis: .vertical)
            } header: {
                Text("So hai cách")
            } footer: {
                Text("Chỉ đổi một thứ. Đổi nhiều thứ cùng lúc thì không biết thứ nào có tác dụng.")
            }
            Section {
                Stepper("\(blocks) lượt mỗi cách", value: $blocks, in: TennisConfig.trialMinBlocks...30)
                Stepper("\(strokes) cú mỗi lượt", value: $strokes, in: 5...20)
            } footer: {
                Text("Tổng cộng \(blocks * 2 * strokes) cú, chia ra nhiều buổi được. \(TennisConfig.trialMinBlocks) lượt mỗi cách là mức ít nhất để thấy được khác biệt lớn, như từ 60% lên 80%.")
            }
            Section {
                Button("Bốc thăm thứ tự và tạo") {
                    let trial = Trial.draw(name: trimmed(name), oldWay: trimmed(oldWay), newWay: trimmed(newWay), blocksPerArm: blocks, strokesPerBlock: strokes)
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
        .navigationTitle("Phiên thử nghiệm mới")
        .navigationBarTitleDisplayMode(.inline)
    }

    /// Blocks carry the trial's name, and the Mac groups them by it.
    private var nameIsTaken: Bool { app.trials.contains { $0.name.compare(trimmed(name), options: .caseInsensitive) == .orderedSame } }

    private func trimmed(_ text: String) -> String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
}
