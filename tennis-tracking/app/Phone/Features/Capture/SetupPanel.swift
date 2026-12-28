import SwiftUI

/// Four steps with their state, and Start. A tap opens a step in place of the list.
@MainActor
struct SetupPanel: View {
    let state: SetupState
    @Binding var showsGuide: Bool
    /// Corner and lens are chosen in the first step, because there is no room for them under the picture.
    let holdsControls: Bool
    let act: (CaptureAction) -> Void
    @State private var open: SetupStep?

    /// `open`: the step to begin with.
    init(state: SetupState, showsGuide: Binding<Bool>, open: SetupStep? = nil, holdsControls: Bool = false, act: @escaping (CaptureAction) -> Void) {
        self.state = state
        _showsGuide = showsGuide
        self.holdsControls = holdsControls
        self.act = act
        _open = State(initialValue: open)
    }

    var body: some View {
        if let open {
            opened(open)
        } else {
            steps
            start
        }
    }

    // MARK: The list

    private var steps: some View {
        PanelScroll {
            if case .warn(let text) = state.safety { Notice(.warning, text: text) }
            ForEach(SetupStep.allCases) { step in
                Button { open = step } label: { SetupRow(step: step, readiness: state.readiness(step), summary: state.summary(step)) }
                    .buttonStyle(.plain)
            }
        }
    }

    @ViewBuilder private var start: some View {
        if let blocker = state.blocker {
            Button {
                if case .step(let step) = blocker { open = step }
            } label: {
                Text(blocker.text).frame(minHeight: Touch.field)
            }
            .buttonStyle(.secondary(Palette.accent))
            .disabled(!blocker.leadsSomewhere)
        } else {
            Button("Start") { act(.start) }.buttonStyle(.field)
        }
    }

    // MARK: One step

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
                case .place:
                    if holdsControls { PictureControls(state: state, act: act) }
                    PlaceStep(state: state, showsGuide: $showsGuide, act: act)
                case .lines: LinesStep(state: state, act: act)
                case .watch: WatchStep(state: state)
                case .people: PeopleStep(state: state, act: act)
                }
            }
        }
        Button(step == .lines && state.lines == nil ? "Để sau, trên video ở nhà" : "Xong") { open = nil }
            .buttonStyle(.secondary(Palette.ink))
    }
}

private extension SetupState.Blocker {
    var leadsSomewhere: Bool { if case .step = self { return true } else { return false } }
}

@MainActor
private struct SetupRow: View {
    let step: SetupStep
    let readiness: Readiness?
    let summary: String

    var body: some View {
        HStack(spacing: Space.m) {
            Image(systemName: readiness.map { Severity($0).symbol } ?? "\(step.rawValue + 1).circle")
                .font(.title2)
                .foregroundStyle(readiness.map { Severity($0).ink } ?? Palette.faint)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(step.title).font(.headline)
                Text(summary).font(.footnote).foregroundStyle(Palette.faint)
            }
            .multilineTextAlignment(.leading)
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
        }
        .padding(.horizontal, Space.m)
        .padding(.vertical, Space.s)
        .frame(maxWidth: .infinity, minHeight: Touch.button)
        .background(Palette.surface, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}
