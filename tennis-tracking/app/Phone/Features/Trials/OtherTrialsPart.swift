import SwiftUI

/// The trials beside the one the page is about, and the way to a new one.
@MainActor
struct OtherTrialsPart: View {
    let trials: [Trial]
    /// Of the trials that are over, by trial.
    let answers: [String: TrialAnswer]
    /// Not where the page above already has a button for it.
    let offersNew: Bool

    var body: some View {
        if offersNew || !trials.isEmpty { part }
    }

    private var part: some View {
        PagePart(trials.isEmpty ? nil : "Các phiên khác") {
            if !trials.isEmpty {
                VStack(spacing: 0) {
                    ForEach(trials) { trial in
                        if trial != trials.first { Hairline() }
                        NavigationLink(value: trial.id) { OtherTrialRow(trial: trial, answer: answers[trial.id]) }.buttonStyle(.plain)
                    }
                }
            }
            if offersNew { NavigationLink("Tạo phiên thử") { TrialEditor() }.buttonStyle(.secondary) }
        }
    }
}

@MainActor
private struct OtherTrialRow: View {
    let trial: Trial
    let answer: TrialAnswer?

    var body: some View {
        HStack(spacing: Space.m) {
            VStack(alignment: .leading, spacing: 3) {
                Text(trial.name).font(.headline)
                Text(state).font(.footnote.weight(.medium)).foregroundStyle(answer?.verdict == .works ? Palette.good : Palette.faint)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
        }
        .padding(.vertical, Space.s)
        .frame(minHeight: Touch.button)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    private var state: String {
        if let answer { return answer.headline }
        return trial.blocksLeft > 0 ? "Còn \(trial.blocksLeft) trên \(trial.order.count) lượt" : "Đánh đủ lượt, chưa đủ kết quả"
    }
}
