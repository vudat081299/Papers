import SwiftUI

/// What a question is about, and its answer below; the question itself, its pictures and what it rests on are on the page it opens.
@MainActor
struct QuestionRow: View {
    let question: PlayerQuestion

    var body: some View {
        NavigationLink { QuestionPage(question: question) } label: {
            RowLabel(question.subject.title, question.answer, symbol: question.subject.symbol, tint: question.subject.tint, value: progress) {
                if let warning = question.warning { StatusPill(severity: .warning, text: warning) }
            }
        }
        .buttonStyle(.row)
        .accessibilityHint(question.subject.question)
    }

    private var progress: String? { question.progress.map { "\($0.text) \($0.unit)" } }
}

private extension PlayerQuestion.Subject {
    var tint: Color {
        switch self {
        case .places: return Palette.signCoral
        case .running: return Palette.signAmber
        case .ground: return Palette.signJade
        case .tiredness: return Palette.signViolet
        case .lastSession: return Palette.signBlue
        case .swing: return Palette.signNight
        }
    }
}
