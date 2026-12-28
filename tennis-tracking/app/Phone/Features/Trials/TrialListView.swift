import SwiftUI
import TennisCore

@MainActor
struct TrialListView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        NavigationStack {
            Group {
                if app.trials.isEmpty {
                    ContentUnavailableView {
                        Label("Chưa có phiên thử nghiệm", systemImage: "arrow.left.arrow.right")
                    } description: {
                        Text("Muốn biết một cách đánh mới có đỡ hỏng không? App bốc thăm thứ tự các lượt cách cũ và cách mới, rồi so kết quả.")
                    } actions: {
                        NavigationLink("Tạo phiên thử nghiệm") { TrialEditor() }.buttonStyle(.borderedProminent)
                    }
                    .background(Color(.systemGroupedBackground))
                } else {
                    List(app.trials) { trial in
                        NavigationLink {
                            TrialDetailView(app: app, trialID: trial.id)
                        } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(trial.name).font(.headline)
                                ProgressView(value: Double(trial.runs.count), total: Double(trial.order.count)) {
                                    Text("Đã chơi \(trial.runs.count) trên \(trial.order.count) lượt").font(.footnote).foregroundStyle(.secondary)
                                }
                            }
                            .padding(.vertical, 4)
                        }
                    }
                }
            }
            .navigationTitle("Thử nghiệm")
            .toolbar {
                if !app.trials.isEmpty {
                    NavigationLink { TrialEditor() } label: { Label("Tạo phiên thử nghiệm", systemImage: "plus") }
                }
            }
        }
    }
}
