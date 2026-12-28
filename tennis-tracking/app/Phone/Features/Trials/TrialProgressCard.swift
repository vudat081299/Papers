import SwiftUI

/// A trial under way: what to do next, never how it is going.
@MainActor
struct TrialProgressCard: View {
    let trial: Trial
    let progress: TrialProgress
    let toRecord: [SessionStrokes]
    let onRecord: (SessionStrokes) -> Void
    let onReplay: () -> Void

    var body: some View {
        Card(trial.nextIndex.map { "Lượt kế, \($0 + 1) trên \(trial.order.count)" } ?? "Đã chơi đủ \(trial.order.count) lượt") {
            if let next = trial.nextIndex {
                Verdict("\(trial.armTitle(next)): \(trial.way(next))")
                Text("Khi quay buổi mới, chọn phiên này ở bước “\(SetupStep.people.title)” trước khi bấm Start.").font(.subheadline)
            } else {
                Verdict(toRecord.isEmpty ? "Còn lượt chưa tính được" : "Còn cú chưa có kết quả")
            }
            if trial.change == .technique, trial.runs.isEmpty {
                Notice(.warning, text: "Đây là kỹ thuật mới: hãy tập 3 đến 4 tuần cho quen rồi mới chơi lượt đầu.")
            }
            GoalBar(title: "Lượt đã đủ kết quả", done: progress.ready, goal: progress.planned)
            ForEach(toRecord) { session in
                Button { onRecord(session) } label: { Label("Ghi kết quả \(session.count) cú, \(session.day)", systemImage: "square.and.pencil") }
                    .buttonStyle(.secondary)
            }
            if !progress.void.isEmpty {
                Notice(.warning, text: "\(Self.names(progress.void)) không có cú nào rõ kết quả, nên phiên này chưa kết thúc được.")
                Button("Đánh lại", action: onReplay).buttonStyle(.secondary).accessibilityLabel("Đánh lại \(Self.names(progress.void).lowercased())")
            }
            MoreText(["Kết quả hiện ra khi xong mọi lượt và mọi cú đã có kết quả Vào, Lưới hay Ngoài. Xem giữa chừng dễ khiến ta dừng đúng lúc may mắn.",
                      "Khởi động khoảng 10 phút trước lượt đầu mỗi buổi. Những cú ấy không tính."], title: "Kết quả đang được giấu")
        }
    }

    private static func names(_ blocks: [Int]) -> String { "Lượt " + blocks.map { "\($0 + 1)" }.joined(separator: ", ") }
}
