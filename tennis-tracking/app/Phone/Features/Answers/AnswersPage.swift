import SwiftUI
import TennisCore

/// Where the most balls are lost, at the top; below it what to do about it and the other questions.
@MainActor
struct AnswersPage: View {
    let results: AnswersModel.Results
    let onRecord: (SessionStrokes) -> Void

    var body: some View {
        HeroPage {
            LostTop(answer: results.lost)
        } compact: {
            HeroStrip(LostAnswer.question, results.lost.headline)
        } content: {
            parts
        }
    }

    @ViewBuilder private var parts: some View {
        NextPracticePart(practice: results.practice, needed: results.needed, isFirst: true)
        if let next = results.toRecord { PagePart { RecordTask(next: next) { onRecord(next) } } }
        if results.missed.total > 0 { MissedPart(missed: results.missed) }
        if !results.questions.isEmpty {
            PagePart("Các câu trả lời khác") { CardFrame { ForEach(results.questions) { QuestionRow(question: $0) } } }
        }
        MoreText(LostAnswer.explanation, title: "Câu trả lời trên từ đâu ra?")
    }
}

@MainActor
private struct RecordTask: View {
    let next: SessionStrokes
    let action: () -> Void
    /// A guess: watch the stroke, tap its result.
    private static let secondsPerStroke = 6.0

    var body: some View {
        TaskRow(title: "\(next.day.prefix(1).uppercased())\(next.day.dropFirst()) còn \(next.count) cú chưa chấm", share: next.shareDone,
                remark: "Chừng \(Format.spokenDuration(max(60, Double(next.count) * Self.secondsPerStroke))), chỉ cần bấm cú hỏng", button: "Chấm", action: action)
    }
}

@MainActor
private struct MissedPart: View {
    let missed: MissedForehands

    var body: some View {
        PagePart("Thuận tay hỏng kiểu gì", remark: missed.scope) {
            DotPiles(out: missed.dots.out, net: missed.dots.net)
            if let route = missed.all.route {
                NavigationLink(value: route) { Label("Xem lại cú hỏng", systemImage: "play.fill") }.buttonStyle(.secondary)
            }
        }
    }
}
