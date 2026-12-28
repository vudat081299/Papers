import SwiftUI

/// Below the ring while blocks are left: what to do next, never how it is going.
@MainActor
struct PlayingParts: View {
    let trial: Trial
    let next: Int
    let progress: TrialProgress
    let toRecord: [SessionStrokes]
    let act: (TrialAction) -> Void

    var body: some View {
        PagePart(isFirst: true) {
            if trial.change == .technique, trial.runs.isEmpty {
                Notice(.warning, text: "Đây là kỹ thuật mới: hãy tập 3 đến 4 tuần cho quen rồi mới chơi lượt đầu.")
            }
            Button { act(.film) } label: {
                HStack(spacing: Space.s) {
                    RecordMark()
                    Text("Quay lượt \(next + 1)")
                }
            }
            .buttonStyle(.primary)
            Text("Trên sân, Watch cho biết lượt nào, mấy cú.").font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
                .multilineTextAlignment(.center).frame(maxWidth: .infinity)
        }
        TrialTasks(progress: progress, played: trial.runs.count, toRecord: toRecord, act: act)
        HiddenResultPart()
    }
}

/// Every block is played, but the comparison still waits.
@MainActor
struct UnfinishedParts: View {
    let trial: Trial
    let progress: TrialProgress
    let toRecord: [SessionStrokes]
    let act: (TrialAction) -> Void

    var body: some View {
        if toRecord.isEmpty, progress.void.isEmpty {
            PagePart(isFirst: true) {
                Text("App còn phân tích các buổi có lượt của phiên này. Mở buổi ấy ở trang Buổi chơi để xem đang chờ gì.").font(.subheadline)
            }
        }
        TrialTasks(progress: progress, played: trial.runs.count, toRecord: toRecord, isFirst: true, act: act)
        HiddenResultPart()
    }
}

/// Results to record and blocks to play again: without them there is no comparison.
@MainActor
private struct TrialTasks: View {
    let progress: TrialProgress
    let played: Int
    /// Sessions, oldest first.
    let toRecord: [SessionStrokes]
    var isFirst = false
    let act: (TrialAction) -> Void

    var body: some View {
        if let first = toRecord.first {
            PagePart(isFirst: isFirst) {
                TaskRow(title: "Còn \(toRecord.reduce(0) { $0 + $1.count }) cú chưa chấm", share: Double(progress.ready) / Double(max(1, played)),
                        remark: "\(progress.ready) trên \(played) lượt đã đủ. Thiếu thì chưa so được hai cách", button: "Chấm") { act(.record(first)) }
            }
        }
        if !progress.void.isEmpty {
            PagePart(isFirst: isFirst && toRecord.isEmpty) {
                Notice(.warning, text: "\(names) không có cú nào rõ kết quả, nên phiên này chưa kết thúc được.")
                Button("Đánh lại \(names.lowercased())") { act(.replay) }.buttonStyle(.secondary)
            }
        }
    }

    private var names: String { "Lượt " + progress.void.map { "\($0 + 1)" }.joined(separator: ", ") }
}

@MainActor
private struct HiddenResultPart: View {
    var body: some View {
        PagePart {
            Text("Kết quả đang được giấu, xem sớm dễ đoán sai.").font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            MoreText(["Kết quả hiện ra khi xong mọi lượt và mọi cú đã có kết quả Vào, Lưới hay Ngoài. Xem giữa chừng dễ khiến ta dừng đúng lúc may mắn.",
                      "Khởi động khoảng 10 phút trước lượt đầu mỗi buổi. Những cú ấy không tính."], title: "Vì sao giấu")
        }
    }
}

/// A trial that is over: how rare its difference would be by chance, and what it does not say.
@MainActor
struct ResultParts: View {
    let result: TrialResult

    private var answer: TrialAnswer { result.answer }

    var body: some View {
        PagePart(answer.chance?.title, remark: answer.chance?.remark, isFirst: true) {
            if let chance = answer.chance {
                ChanceChart(chance: chance)
            } else {
                ForEach(answer.explanation, id: \.self) { Text($0).font(.subheadline) }
            }
        }
        if result.unverifiedSessions > 0 {
            Notice(.warning, title: "\(result.unverifiedSessions) buổi chưa kiểm được giờ", text: "Giờ của Watch và video có thể lệch, nên vài cú ở đầu hay cuối lượt có thể nằm sai lượt.")
                .padding(.bottom, Space.l)
        }
        PagePart {
            ForEach(answer.cautions, id: \.self) { Text($0).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint) }
            SideBySide(alignment: .center) {
                MoreText(answer.explanation)
            } trailing: {
                NavigationLink("Thử điều khác") { TrialEditor() }.buttonStyle(.compact)
            }
        }
    }
}
