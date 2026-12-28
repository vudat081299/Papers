import SwiftUI
import TennisCore

@MainActor
struct AnswersPage: View {
    let results: AnswersModel.Results
    let trials: [Trial]
    /// Of the trials that are over.
    var outcomes: [String: TrialAnswer] = [:]
    var onFilm: (() -> Void)?
    let onRecord: (SessionStrokes) -> Void

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                if results.strokes == 0 { empty } else { answers }
                TrialListCard(trials: trials, outcomes: outcomes)
            }
            // The large title brings its own room.
            .padding([.horizontal, .bottom], Space.l)
        }
    }

    private var empty: some View {
        EmptyState("Chưa có gì để trả lời", text: "Quay một buổi rồi ghi kết quả từng cú. Từ \(TennisConfig.missMinTotal) cú thuận tay dùng được trong ít nhất \(TennisConfig.missMinSessions) buổi, app mới nói bạn hay hỏng khi nào.") {
            if let onFilm {
                Button(action: onFilm) { Label("Quay buổi mới", systemImage: "video.fill") }.buttonStyle(.primary)
            }
        }
    }

    @ViewBuilder private var answers: some View {
        Text("\(Format.number(Double(results.strokes))) cú, \(results.sessions) buổi")
            .font(.subheadline).foregroundStyle(Palette.faint)
            .frame(maxWidth: .infinity, alignment: .leading)
        // What is already worth reading comes first; a question that still waits says how much is missing.
        if results.miss.state == .waiting {
            early
            AnswerCard(answer: results.miss, action: record)
        } else {
            AnswerCard(answer: results.miss, action: record)
            if let practice = results.practice { PracticeCard(suggestion: practice) }
            early
        }
        if results.fatigue.state != .waiting { AnswerCard(answer: results.fatigue) }
        if !open.isEmpty { OpenQuestionsCard(questions: open) }
        WeeklyLoadCard(load: results.load)
    }

    @ViewBuilder private var early: some View { if let look = results.early { EarlyLookCard(look: look) } }

    private var record: AnswerCard.Action? {
        results.toRecord.map { next in
            AnswerCard.Action(title: "Ghi kết quả \(next.count) cú, \(next.day)", short: "Ghi thêm \(next.count) cú") { onRecord(next) }
        }
    }

    private var open: [OpenQuestionsCard.Question] {
        var list: [OpenQuestionsCard.Question] = []
        if results.fatigue.state == .waiting { list.append(.init(text: results.fatigue.question, need: results.fatigue.note ?? "")) }
        if results.practice == nil { list.append(.init(text: PracticeSuggestion.question, need: PracticeSuggestion.missing(results.miss.state))) }
        return list
    }
}
