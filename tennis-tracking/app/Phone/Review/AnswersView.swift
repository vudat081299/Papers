import SwiftUI
import TennisCore

/// Answers that need several sessions: misses, tiredness, and what to practise next.
@MainActor
struct AnswersView: View {
    private struct Results: Sendable {
        var strokes: Int
        var report: MissReport
        var miss: MissAnswer
        var fatigue: FatigueAnswer
    }

    @Environment(AppModel.self) private var app
    @State private var results: Results?

    var body: some View {
        NavigationStack {
            Group {
                if let results {
                    if results.strokes == 0 { empty } else { answers(results) }
                } else {
                    ProgressView("Đang tính…").frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .navigationTitle("Trả lời")
        }
        // Appearing again after new results were tapped in must recompute too.
        .onAppear { Task { await load() } }
        .onChange(of: app.analysis.revision) { Task { await load() } }
    }

    private var empty: some View {
        ContentUnavailableView("Chưa có gì để trả lời", systemImage: "questionmark.bubble",
                               description: Text("Quay một buổi, rồi ghi kết quả Vào, Lưới, Ngoài cho từng cú. App sẽ cho biết bạn hay hỏng khi nào."))
    }

    private func answers(_ results: Results) -> some View {
        ScrollView {
            VStack(spacing: 16) {
                missCard(results.report, results.miss)
                fatigueCard(results.fatigue)
                practiceCard(results.report)
            }
            .padding(16)
        }
        .background(Color(.systemGroupedBackground))
    }

    private func missCard(_ report: MissReport, _ answer: MissAnswer) -> some View {
        Card("Tôi hỏng cú thuận tay khi nào?") {
            headline(answer.headline, isConclusive: answer.isConclusive)
            if answer.isConclusive, let running = report.runningRate, let standing = report.standingRate {
                rate("Khi đang chạy", running, report.runningCount)
                rate("Khi đã đứng lại", standing, report.standingCount)
            }
            Text(answer.detail).font(.subheadline).foregroundStyle(.secondary)
            if report.verdict == .notEnough {
                ProgressView(value: Double(min(report.n, TennisConfig.missMinTotal)), total: Double(TennisConfig.missMinTotal)) {
                    Text("\(report.n) trên \(TennisConfig.missMinTotal) cú").font(.footnote)
                }
            }
            Text("Chỉ tính cú thuận tay có kết quả rõ, có vị trí, và rõ là đang chạy hoặc đã đứng lại.").font(.footnote).foregroundStyle(.secondary)
        }
    }

    private func rate(_ title: String, _ value: Double, _ count: Int) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(title)
                Spacer()
                Text("hỏng \(Format.percent(value))").font(.headline.monospacedDigit())
            }
            ProgressView(value: min(1, max(0, value))).tint(.red)
            Text("\(count) cú").font(.footnote).foregroundStyle(.secondary)
        }
        .font(.subheadline)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(title): hỏng \(Format.percent(value)), \(count) cú")
    }

    private func fatigueCard(_ answer: FatigueAnswer) -> some View {
        Card("Cuối buổi tôi có hỏng nhiều hơn không?") {
            headline(answer.headline, isConclusive: answer.isConclusive)
            Text(answer.detail).font(.subheadline).foregroundStyle(.secondary)
        }
    }

    private func practiceCard(_ report: MissReport) -> some View {
        Card("Tuần tới nên tập gì?") {
            if let suggestion = PracticeSuggestion(report) {
                headline(suggestion.title, isConclusive: true)
                Text(suggestion.detail).font(.subheadline).foregroundStyle(.secondary)
                NavigationLink("Tạo phiên thử nghiệm") {
                    TrialEditor(name: suggestion.title, oldWay: "Đánh như thường lệ", newWay: "Dừng hẳn rồi mới đánh")
                }
                .buttonStyle(.borderedProminent)
                .frame(minHeight: Theme.minTouch)
            } else {
                headline("Chưa rõ", isConclusive: false)
                Text(report.verdict == .notEnough || report.verdict == .tooManyUnsure
                     ? "App chỉ đề xuất khi đã biết chắc bạn hỏng nhiều trong tình huống nào. Hãy ghi kết quả cho thêm cú thuận tay."
                     : "Chưa thấy việc chạy làm bạn hỏng nhiều hơn, nên app không đề xuất bài riêng.")
                    .font(.subheadline).foregroundStyle(.secondary)
            }
        }
    }

    private func headline(_ text: String, isConclusive: Bool) -> some View {
        Label(text, systemImage: isConclusive ? "checkmark.seal.fill" : "questionmark.circle")
            .font(.title3.weight(.semibold))
            .foregroundStyle(isConclusive ? Color.accentColor : .primary)
    }

    private func load() async {
        let sessions = await app.allRows()
        results = await Self.compute(sessions)
    }

    nonisolated private static func compute(_ sessions: [SessionRows]) async -> Results {
        let rows = sessions.flatMap(\.rows)
        return Results(strokes: rows.count, report: MissAnalysis.run(rows), miss: MissAnswer(sessions), fatigue: FatigueAnswer(sessions))
    }
}
