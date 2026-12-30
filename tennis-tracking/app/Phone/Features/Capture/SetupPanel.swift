import SwiftUI

/// Four checks with their state, and Start. A tap opens a check in place of the list.
@MainActor
struct SetupPanel: View {
    let state: SetupState
    @Binding var showsGuide: Bool
    let act: (CaptureAction) -> Void
    @State private var open: SetupStep?

    /// `open`: the step to begin with.
    init(state: SetupState, showsGuide: Binding<Bool>, open: SetupStep?, act: @escaping (CaptureAction) -> Void) {
        self.state = state
        _showsGuide = showsGuide
        self.act = act
        _open = State(initialValue: open)
    }

    var body: some View {
        if let open {
            opened(open)
        } else {
            checks
            start
        }
    }

    // MARK: The list

    private var checks: some View {
        PanelScroll {
            Text(state.title).font(.title2.bold()).accessibilityAddTraits(.isHeader)
            if let turn = state.turn { Text("\(turn.place): \(turn.cue.title)").font(.subheadline.weight(.semibold)) }
            if case .warn(let text) = state.safety { Notice(.warning, text: text) }
            if let time = state.reopens {
                Button { act(.reopen) } label: {
                    HStack(spacing: Space.s) {
                        RecordMark()
                        Text("Ghi tiếp buổi \(time)")
                    }
                }
                .buttonStyle(.fieldGlass)
                .disabled(!state.canReopenNow)
                Text("Quay nối vào buổi vừa Stop; bấm Start thì thành buổi mới. Vạch sân đánh dấu lại bây giờ hay ở nhà đều được.").font(.footnote).foregroundStyle(Palette.faint)
            }
            VStack(spacing: 0) {
                ForEach(SetupStep.allCases) { step in
                    Button { open = step } label: { SetupCheck(title: step.title, readiness: state.readiness(step), summary: state.summary(step)) }
                        .buttonStyle(.plain)
                }
            }
            SavingSwitch(isOn: state.saves, warning: state.savingWarning, act: act)
        }
    }

    @ViewBuilder private var start: some View {
        if let blocker = state.blocker {
            Button(blocker.text) {
                if case .step(let step) = blocker { open = step }
            }
            .buttonStyle(.fieldGlass)
            .disabled(!blocker.leadsSomewhere)
        } else {
            Button { act(.start) } label: {
                HStack(spacing: Space.m) {
                    RecordMark()
                    Text("Start")
                }
            }
            .buttonStyle(.field)
        }
    }

    // MARK: One check

    @ViewBuilder private func opened(_ step: SetupStep) -> some View {
        Button { open = nil } label: {
            HStack(spacing: Space.s) {
                Image(systemName: "chevron.left").accessibilityHidden(true)
                Text(step.title)
                Spacer(minLength: 0)
            }
            .font(.headline)
            .frame(minHeight: Touch.small)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(step.title). Trở lại danh sách")
        PanelScroll {
            VStack(alignment: .leading, spacing: Space.m) {
                switch step {
                case .place: PlaceStep(state: state, showsGuide: $showsGuide, act: act)
                case .lines: LinesStep(state: state, act: act)
                case .watch: WatchStep(state: state, act: act)
                case .people: PeopleStep(state: state, act: act)
                }
            }
        }
        // Good lines leave nothing to do here.
        .onChange(of: state.lines) { _, lines in if step == .lines, lines?.readiness == .good { open = nil } }
        Button(step == .lines && state.lines == nil ? "Để sau, trên video ở nhà" : "Xong") { open = nil }.buttonStyle(.fieldGlass)
    }
}

/// Off unless the player wants it: what is left out is gone.
@MainActor
private struct SavingSwitch: View {
    let isOn: Bool
    let warning: String?
    let act: (CaptureAction) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Toggle("Tiết kiệm pin và dung lượng", isOn: Binding(get: { isOn }, set: { act(.save($0)) }))
                // The switch draws a little past its frame, where the panel would cut it off.
                .padding(.trailing, Space.xs)
                .font(.subheadline.weight(.semibold))
                .tint(Palette.good)
                .frame(minHeight: Touch.small)
            Text([CaptureOptionsView.savingNote, warning].compactMap { $0 }.joined(separator: " "))
                .font(.footnote)
                .foregroundStyle(Palette.faint)
            Button("Chỉnh cách quay") { act(.tune) }.buttonStyle(.text)
        }
    }
}

private extension SetupState.Blocker {
    var leadsSomewhere: Bool { if case .step = self { return true } else { return false } }
}

@MainActor
private struct SetupCheck: View {
    let title: String
    /// `nil` until something is known about it.
    let readiness: Severity?
    let summary: String

    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: readiness?.symbol ?? "circle")
                .font(.title2)
                .foregroundStyle(readiness?.ink ?? Palette.faint)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(.subheadline.weight(.semibold))
                Text(summary).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            }
            .multilineTextAlignment(.leading)
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
        }
        .frame(maxWidth: .infinity, minHeight: 46)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}
