import SwiftUI

@MainActor
struct TrialListCard: View {
    let trials: [Trial]
    @Environment(AppModel.self) private var app

    var body: some View {
        Card("Thử nghiệm") {
            if trials.isEmpty {
                Text("Cách đánh mới có đỡ hỏng không? App bốc thăm lượt cách cũ, lượt cách mới, rồi so kết quả.").font(.subheadline)
                NavigationLink { TrialEditor() } label: { Text("Tạo phiên thử nghiệm") }.buttonStyle(.secondary)
            }
            ForEach(trials) { trial in
                NavigationLink { TrialDetailView(app: app, trialID: trial.id) } label: { TrialRow(trial: trial) }.buttonStyle(.plain)
            }
        } trailing: {
            if !trials.isEmpty { add }
        }
    }

    private var add: some View {
        NavigationLink { TrialEditor() } label: {
            Image(systemName: "plus").font(.headline).frame(minWidth: Touch.small, alignment: .trailing)
        }
        .buttonStyle(.text)
        .accessibilityLabel("Tạo phiên thử nghiệm")
        // The taller tap area must not push the title down.
        .padding(.vertical, -Space.m)
    }
}

@MainActor
private struct TrialRow: View {
    let trial: Trial

    var body: some View {
        let (played, all) = (trial.runs.count, trial.order.count)
        HStack(spacing: Space.m) {
            VStack(alignment: .leading, spacing: 6) {
                Text(trial.name).font(.subheadline.weight(.semibold))
                Text(played < all ? "Đã chơi \(played) trên \(all) lượt" : "Đã chơi đủ \(all) lượt").font(.subheadline).foregroundStyle(Palette.faint)
                ProgressView(value: Double(min(played, all)), total: Double(max(1, all))).tint(Palette.accent).accessibilityHidden(true)
            }
            Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
        }
        .frame(minHeight: Touch.small)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}
