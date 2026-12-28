import SwiftUI

/// A trial under way: what to do next, never how it is going.
@MainActor
struct TrialProgressCard: View {
    let trial: Trial
    let progress: TrialProgress
    let toRecord: [SessionStrokes]
    @Environment(AppModel.self) private var app

    var body: some View {
        Card {
            if let next = trial.nextIndex {
                AnswerHeading(question: "Lượt kế, \(next + 1) trên \(trial.order.count)", headline: "\(trial.armTitle(next)): \(trial.way(next))")
                Text("Khi quay buổi mới, chọn phiên này trước khi bấm Start.").font(.subheadline)
            } else {
                AnswerHeading(question: "Đã chơi đủ \(trial.order.count) lượt", headline: "Còn cú chưa ghi kết quả")
            }
            if trial.change == .technique, trial.runs.isEmpty {
                Notice(.warning, text: "Đây là kỹ thuật mới: hãy tập 3 đến 4 tuần cho quen rồi mới chơi lượt đầu.")
            }
            GoalBar(title: "Lượt đã đủ kết quả", done: progress.ready, goal: progress.planned)
            ForEach(toRecord) { session in
                NavigationLink { SessionDetailView(app: app, sessionID: session.id) { _ in } } label: {
                    Label("Ghi \(session.count) cú, \(session.day)", systemImage: "square.and.pencil")
                }
                .buttonStyle(.secondary)
            }
            MoreText(["Kết quả hiện ra khi xong mọi lượt và mọi cú đã ghi Vào, Lưới hay Ngoài. Xem giữa chừng dễ khiến ta dừng đúng lúc may mắn.",
                      "Khởi động khoảng 10 phút trước lượt đầu mỗi buổi. Những cú ấy không tính."], title: "Kết quả đang được giấu")
        }
    }
}
