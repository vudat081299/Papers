import SwiftUI
import TennisCore

@MainActor
struct TrialDetailView: View {
    let trialID: String
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var progress: TrialProgress?
    @State private var asksToDelete = false

    private var trial: Trial? { app.trials.first { $0.id == trialID } }

    var body: some View {
        Group {
            if let trial { page(trial) } else { ContentUnavailableView("Phiên này đã bị xoá", systemImage: "trash") }
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            Button("Xoá phiên thử nghiệm", systemImage: "trash", role: .destructive) { asksToDelete = true }
        }
        .confirmationDialog("Xoá phiên thử nghiệm?", isPresented: $asksToDelete, titleVisibility: .visible) {
            Button("Xoá", role: .destructive) {
                Task {
                    await app.deleteTrial(trialID)
                    dismiss()
                }
            }
        } message: {
            Text("Các buổi đã quay vẫn còn. Chỉ mất thứ tự bốc thăm và kết quả so sánh.")
        }
        .onAppear { Task { await load() } }
        .onChange(of: app.analysis.revision) { Task { await load() } }
    }

    private func page(_ trial: Trial) -> some View {
        ScrollView {
            VStack(spacing: 16) {
                Card {
                    LabeledContent("Cách cũ") { Text(trial.oldWay).multilineTextAlignment(.trailing) }
                    LabeledContent("Cách mới") { Text(trial.newWay).multilineTextAlignment(.trailing) }
                }
                if let progress { result(trial, progress) } else { ProgressView().frame(maxWidth: .infinity) }
                order(trial)
            }
            .padding(16)
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle(trial.name)
    }

    @ViewBuilder private func result(_ trial: Trial, _ progress: TrialProgress) -> some View {
        if let report = progress.report {
            let answer = TrialAnswer(report, unverified: progress.unverifiedSessions, change: trial.change)
            Card("Kết quả") {
                Label(answer.headline, systemImage: report.verdict == .works ? "checkmark.seal.fill" : "questionmark.circle")
                    .font(.title3.weight(.semibold))
                Text(answer.detail).font(.subheadline).foregroundStyle(.secondary)
            }
        } else {
            Card("Kết quả đang được giấu") {
                Text("Xem giữa chừng dễ khiến ta dừng đúng lúc may mắn. Kết quả hiện ra khi xong mọi lượt và mọi cú đã ghi Vào, Lưới hay Ngoài.")
                    .font(.subheadline).foregroundStyle(.secondary)
                ProgressView(value: Double(progress.ready), total: Double(max(1, progress.planned))) {
                    Text("\(progress.ready) trên \(progress.planned) lượt đã đủ kết quả").font(.subheadline)
                }
                if trial.nextIndex != nil {
                    Text("Chơi tiếp: khi quay buổi mới, chọn phiên này ở mục Phiên thử nghiệm. Khởi động khoảng 10 phút trước lượt đầu; những cú ấy không tính.").font(.subheadline)
                    if trial.change == .technique, trial.runs.isEmpty {
                        Text("Đây là kỹ thuật mới: hãy tập 3–4 tuần cho quen rồi mới chơi lượt đầu.").font(.subheadline)
                    }
                }
                ForEach(progress.unrecorded.sorted { $0.key < $1.key }, id: \.key) { id, count in
                    NavigationLink {
                        SessionDetailView(app: app, sessionID: id) { _ in }
                    } label: {
                        Label("Ghi kết quả cho \(count) cú, buổi \(day(id))", systemImage: "square.and.pencil").frame(minHeight: Theme.minTouch)
                    }
                }
            }
        }
    }

    private func order(_ trial: Trial) -> some View {
        Card("Thứ tự đã bốc thăm") {
            let played = Set(trial.runs.map(\.index))
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 84), spacing: 8)], spacing: 8) {
                ForEach(trial.order.indices, id: \.self) { index in
                    let isNew = trial.order[index] == "new"
                    HStack(spacing: 4) {
                        Text("\(index + 1)").monospacedDigit().foregroundStyle(.secondary)
                        Text(isNew ? "Mới" : "Cũ").fontWeight(.semibold)
                        if played.contains(index) { Image(systemName: "checkmark").foregroundStyle(.green) }
                    }
                    .font(.footnote)
                    .frame(maxWidth: .infinity, minHeight: 34)
                    .background((isNew ? Color.accentColor : Color.orange).opacity(0.15), in: RoundedRectangle(cornerRadius: 8))
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Lượt \(index + 1), \(trial.armTitle(index))\(played.contains(index) ? ", đã chơi" : "")")
                }
            }
        }
    }

    private func day(_ id: String) -> String {
        app.sessions?.first { $0.id == id }.map { Format.shortDay($0.date) } ?? "cũ"
    }

    private func load() async {
        guard let trial else { return }
        progress = await Self.compute(trial, app.repository)
    }

    nonisolated private static func compute(_ trial: Trial, _ repository: SessionRepository) async -> TrialProgress {
        var bundles: [SessionBundle] = []
        for id in Set(trial.runs.map(\.sessionID)) {
            if let bundle = try? await repository.bundle(id) { bundles.append(bundle) }
        }
        return TrialProgress.make(trial, bundles: bundles)
    }
}
