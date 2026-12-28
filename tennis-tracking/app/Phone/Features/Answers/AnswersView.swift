import SwiftUI
import TennisCore

/// Answers that need several sessions: misses, tiredness, and what to practise next.
@MainActor
struct AnswersView: View {
    private struct Walk: Identifiable {
        var sessionID: String
        var purpose: OutcomeWalk.Purpose
        var id: String { "\(sessionID)/\(purpose)" }
    }

    @State private var model: AnswersModel
    @State private var walk: Walk?

    init(app: AppModel) { _model = State(initialValue: AnswersModel(app: app)) }

    var body: some View {
        NavigationStack {
            Group {
                if let results = model.results {
                    if results.strokes == 0 { empty } else { answers(results) }
                } else {
                    ProgressView("Đang tính…").frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .navigationTitle("Trả lời")
        }
        .sheet(item: $walk, onDismiss: { Task { await model.load() } }) { walk in
            OutcomeWalkView(walk: model.walk(walk.purpose, session: walk.sessionID))
        }
        // Appearing again after new results were tapped in must recompute too.
        .onAppear { Task { await model.load() } }
        .onChange(of: model.app.analysis.revision) { Task { await model.load() } }
    }

    private var empty: some View {
        ContentUnavailableView("Chưa có gì để trả lời", systemImage: "questionmark.bubble",
                               description: Text("Quay một buổi rồi ghi kết quả từng cú. Sau buổi đầu bạn đã có số cú, đoạn phim từng cú và những cú bạn đánh dấu. Muốn biết mình hay hỏng khi nào thì cần khoảng \(TennisConfig.missMinTotal) cú thuận tay có kết quả, thường là vài buổi."))
    }

    private func answers(_ results: AnswersModel.Results) -> some View {
        ScrollView {
            VStack(spacing: 16) {
                soFar(results)
                missCard(results.report, results.miss)
                fatigueCard(results.fatigue)
                practiceCard(results.practice, results.report)
                loadCard(results.load)
            }
            .padding(16)
        }
        .background(Color(.systemGroupedBackground))
    }

    private func soFar(_ results: AnswersModel.Results) -> some View {
        Card("Đến nay") {
            Text("\(results.strokes) cú trong \(results.sessions) buổi, \(results.recorded) cú đã ghi kết quả.").font(.subheadline)
            if let latest = results.latest {
                Text("Buổi gần nhất, \(Format.shortDay(latest.date))").font(.subheadline.weight(.semibold))
                Text((StrokeKind.playable + [.unknown]).compactMap { kind in latest.counts[kind].map { "\($0) \(kind.title.lowercased())" } }.joined(separator: " · "))
                    .font(.subheadline).foregroundStyle(.secondary)
                NavigationLink {
                    SessionDetailView(app: model.app, sessionID: latest.id) { _ in }
                } label: {
                    Label(latest.hasClips ? "Xem lại từng cú" : "Mở buổi này", systemImage: "play.rectangle").frame(minHeight: Theme.minTouch)
                }
                if latest.marked > 0 {
                    Button("Ghi kết quả \(latest.marked) cú đã đánh dấu", systemImage: "flag.fill") { walk = Walk(sessionID: latest.id, purpose: .marked) }
                        .frame(minHeight: Theme.minTouch)
                }
            }
            if let next = results.toRecord {
                Button("Ghi kết quả \(next.count) cú thuận tay, buổi \(Format.shortDay(next.date))") { walk = Walk(sessionID: next.id, purpose: .forehands) }
                    .buttonStyle(.primary)
            }
        }
    }

    private func loadCard(_ load: WeeklyLoad) -> some View {
        Card("Bạn đánh bao nhiêu mỗi tuần?") {
            let most = Double(max(1, load.counts.max() ?? 0))
            ForEach(load.counts.indices, id: \.self) { index in
                ProgressView(value: Double(load.counts[index]), total: most) {
                    LabeledContent(WeeklyLoad.title(index), value: "\(load.counts[index]) cú").font(.subheadline)
                }
                .accessibilityElement(children: .combine)
            }
            if let note = load.note { Notice(level: .info, text: note) }
            Text("Mọi loại cú, chỉ tính những buổi có đeo Watch. " + WeeklyLoad.pain).font(.footnote).foregroundStyle(.secondary)
        }
    }

    private func missCard(_ report: MissReport, _ answer: MissAnswer) -> some View {
        Card("Tôi hỏng cú thuận tay khi nào?") {
            headline(answer.headline, isConclusive: answer.isConclusive)
            if answer.isConclusive, let running = report.runningRate, let standing = report.standingRate {
                rate("Khi đang chạy", running, report.runningCount)
                rate("Khi đã đứng lại", standing, report.standingCount)
            }
            Text(answer.detail).font(.subheadline).foregroundStyle(.secondary)
            if let next = report.nextLook {
                ProgressView(value: Double(min(report.available, next)), total: Double(next)) {
                    Text("\(report.available) trên \(next) cú").font(.footnote)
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

    private func practiceCard(_ suggestion: PracticeSuggestion?, _ report: MissReport) -> some View {
        Card("Tuần tới nên tập gì?") {
            if let suggestion {
                headline(suggestion.title, isConclusive: true)
                Text(suggestion.detail).font(.subheadline).foregroundStyle(.secondary)
                NavigationLink("Tạo phiên thử nghiệm") {
                    TrialEditor(TrialDraft(name: suggestion.title, oldWay: PracticeSuggestion.oldWay, newWay: PracticeSuggestion.newWay))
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
}
