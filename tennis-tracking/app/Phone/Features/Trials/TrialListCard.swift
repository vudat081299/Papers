import SwiftUI

@MainActor
struct TrialListCard: View {
    let trials: [Trial]
    let outcomes: [String: TrialAnswer]
    @Environment(AppModel.self) private var app

    var body: some View {
        CardFrame("Thử nghiệm") {
            if trials.isEmpty {
                CardPart {
                    Text("Cách đánh mới có đỡ hỏng không? App bốc thăm lượt cách cũ, lượt cách mới, rồi so kết quả.").font(.subheadline)
                    NavigationLink { TrialEditor() } label: { Text("Tạo phiên thử nghiệm") }.buttonStyle(.secondary)
                }
            }
            ForEach(trials) { trial in
                NavigationLink { TrialDetailView(app: app, trialID: trial.id) } label: { CardPart { TrialRow(trial: trial, outcome: outcomes[trial.id]) } }
                    .buttonStyle(.plain)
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
        .tightTouch()
    }
}

@MainActor
private struct TrialRow: View {
    let trial: Trial
    /// Only once the trial is over and every stroke has a result.
    let outcome: TrialAnswer?

    var body: some View {
        HStack(spacing: Space.m) {
            VStack(alignment: .leading, spacing: 6) {
                Text(trial.name).font(.subheadline.weight(.semibold))
                if let outcome { result(outcome) } else { progress }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
        }
        .frame(minHeight: Touch.small)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    private func result(_ outcome: TrialAnswer) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.xs) {
            if let symbol = outcome.symbol { Image(systemName: symbol).accessibilityHidden(true) }
            Text(outcome.headline)
        }
        .font(.subheadline)
        .foregroundStyle(outcome.isGood ? Palette.good : Palette.faint)
    }

    @ViewBuilder private var progress: some View {
        let (played, all) = (trial.runs.count, trial.order.count)
        Text(played < all ? "Đã chơi \(played) trên \(all) lượt" : "Đã chơi đủ \(all) lượt").font(.subheadline).foregroundStyle(Palette.faint)
        ShareBar(share: Double(played) / Double(max(1, all)))
    }
}
