import SwiftUI
import TennisCore

/// When the player misses, at the top; below it what to do about it and the other questions.
@MainActor
struct AnswersPage: View {
    let results: AnswersModel.Results
    let onRecord: (SessionStrokes) -> Void

    var body: some View {
        HeroPage {
            MissTop(answer: results.miss, missed: results.missed)
        } compact: {
            HeroStrip(MissAnswer.question, results.miss.headline)
        } content: {
            parts
        }
    }

    /// Something to do stands above what there is to read.
    private var hasTask: Bool {
        if case .waiting = results.miss.state { return true }
        return results.suggestion != nil || results.toRecord != nil
    }

    @ViewBuilder private var parts: some View {
        if let suggestion = results.suggestion { SuggestionPart(suggestion: suggestion) }
        if let next = results.toRecord {
            PagePart(isFirst: results.suggestion == nil) { RecordTask(next: next) { onRecord(next) } }
        }
        if case .waiting(let waiting) = results.miss.state {
            PagePart(isFirst: results.toRecord == nil) {
                GoalRows(goals: waiting.conditions)
                Text(results.miss.scope).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            }
        }
        if let warning = results.miss.warning { Notice(.warning, text: warning).padding(.bottom, Space.l) }
        if results.missed.total > 0 { MissedPart(missed: results.missed, isFirst: !hasTask) }
        ForEach(results.questions) { question in
            Hairline()
            QuestionRow(question: question)
        }
    }
}

@MainActor
private struct SuggestionPart: View {
    let suggestion: PracticeSuggestion

    var body: some View {
        PagePart(isFirst: true) {
            SideBySide(alignment: .center) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(suggestion.title).font(.headline)
                    Text(PracticeSuggestion.remark).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint).fixedSize(horizontal: false, vertical: true)
                    MoreText(suggestion.explanation, title: "Tập thế nào").padding(.top, Space.xs)
                }
                .frame(minWidth: 150, idealWidth: 150, maxWidth: .infinity, alignment: .leading)
            } trailing: {
                NavigationLink("Tạo phiên thử") { TrialEditor(suggestion.trial) }.buttonStyle(.compact)
            }
        }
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
                remark: "Chừng \(Format.spokenDuration(max(60, Double(next.count) * Self.secondsPerStroke))), mỗi cú một chạm", button: "Chấm", action: action)
    }
}

@MainActor
private struct MissedPart: View {
    let missed: MissedForehands
    let isFirst: Bool

    var body: some View {
        PagePart("Hỏng kiểu gì", remark: missed.scope, isFirst: isFirst) {
            DotPiles(out: missed.dots.out, net: missed.dots.net)
            if let route = missed.all.route {
                NavigationLink(value: route) { Label("Xem lại cú hỏng", systemImage: "play.fill") }.buttonStyle(.secondary)
            }
        }
    }
}
