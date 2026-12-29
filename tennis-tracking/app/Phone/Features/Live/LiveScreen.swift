import SwiftUI
import TennisCore

enum LiveScreenAction { case close, start, stop, openSession, account }

/// Made to be read by somebody the phone is held out to, or on a wall: the last stroke is as large as it fits, the wrist moves below it.
@MainActor
struct LiveScreen<Curve: View>: View {
    let state: LiveState
    let act: (LiveScreenAction) -> Void
    @ViewBuilder let curve: Curve
    @Environment(\.verticalSizeClass) private var height

    private var isWide: Bool { height == .compact }

    var body: some View {
        VStack(spacing: isWide ? Space.s : Space.l) {
            topBar
            if let web = state.web { LiveWebLine(web: web) { act(.account) } }
            switch state.stage {
            case .ready(let problem): LiveReady(problem: problem) { act(.start) }
            case .opening: LiveOpening()
            case .playing: playing
            case .stopping, .receiving, .finished: LiveTransfer(state: state, onOpen: { act(.openSession) })
            }
        }
        .padding(.horizontal, isWide ? Space.l : Space.page)
        .padding(.vertical, Space.s)
        // The stroke fills the screen already, and a page that scrolls cannot be shown to anybody.
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .nightScreen()
    }

    private var topBar: some View {
        HStack(spacing: Space.m) {
            Button { act(.close) } label: {
                Image(systemName: "xmark").font(.system(size: 17, weight: .semibold)).foregroundStyle(Palette.onNight)
                    .frame(width: Touch.small, height: Touch.small)
                    .background(Palette.nightGlass, in: Circle())
            }
            .accessibilityLabel("Đóng")
            if state.stage == .playing { LiveSignalLine(signal: state.signal) }
            Spacer(minLength: 0)
            if state.isMadeUp { Text("Số dựng sẵn").font(.footnote.weight(.semibold)).foregroundStyle(Palette.nightAmber) }
            if state.stage == .playing, let seconds = state.seconds {
                Text(Format.clock(seconds)).font(.title3.weight(.semibold).monospacedDigit()).foregroundStyle(Palette.onNightFaint)
                    .accessibilityLabel("Đã ghi \(Format.spokenDuration(seconds))")
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    @ViewBuilder private var playing: some View {
        if isWide {
            HStack(alignment: .bottom, spacing: Space.xl) {
                VStack(spacing: Space.s) {
                    LiveStrokeView(state: state).frame(maxHeight: .infinity)
                    facts
                }
                .frame(maxWidth: .infinity)
                VStack(spacing: Space.m) {
                    curve
                    stop.frame(maxWidth: 220)
                }
                .frame(maxWidth: .infinity)
            }
        } else {
            LiveStrokeView(state: state).frame(maxHeight: .infinity)
            curve.frame(maxHeight: 220)
            facts
            stop
        }
    }

    private var facts: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.xl) {
            LiveFact(value: "\(state.strokes)", unit: state.strokesCaption)
            if let bpm = state.bpm { LiveFact(value: "\(bpm)", unit: "nhịp/phút", symbol: "heart.fill") }
            Spacer(minLength: 0)
        }
    }

    private var stop: some View {
        Button { act(.stop) } label: {
            HStack(spacing: Space.s) {
                RecordMark(isStop: true)
                Text("Stop")
            }
        }
        .buttonStyle(.stop)
    }
}

/// The name of the last stroke and its speed.
@MainActor
private struct LiveStrokeView: View {
    let state: LiveState
    @Environment(\.verticalSizeClass) private var height
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let hit = state.latest { stroke(hit) } else { Text(state.waiting).font(.system(size: 44, weight: .bold)).tracking(-1) }
            if let remark = state.remark { Text(remark).font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint).padding(.top, Space.s) }
        }
        .minimumScaleFactor(0.5)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .animation(.easeOut(duration: 0.2), value: state.latest?.id)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.updatesFrequently)
    }

    private func stroke(_ hit: LiveHit) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: Space.m) {
                KindShape(kind: hit.shape).fill(hit.hasKind ? hit.shape.color : Palette.onNightFaint).frame(width: 30, height: 30).accessibilityHidden(true)
                Text(hit.title).lineLimit(1)
            }
            // Without a speed the name is all there is, and takes its place.
            .font(.system(size: hit.peakDPS == nil ? 64 : 44, weight: .bold)).tracking(-1)
            if let peak = hit.peakDPS {
                HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                    Text(Format.number(peak)).font(.system(size: height == .compact ? 96 : 120, weight: .bold)).monospacedDigit().tracking(-5).lineLimit(1)
                    Text("°/s").font(.title.weight(.semibold)).foregroundStyle(Palette.onNightFaint)
                }
                Text("Tốc độ vung").font(.headline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
            }
        }
        .id(hit.id)
        // The old one goes at once: two of them would not fit.
        .transition(.asymmetric(insertion: reduceMotion ? .opacity : .scale(scale: 0.9, anchor: .leading).combined(with: .opacity), removal: .identity))
    }
}

/// A number and what it counts.
@MainActor
private struct LiveFact: View {
    let value: String
    let unit: String
    var symbol: String?

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            if let symbol { Image(systemName: symbol).font(.headline).foregroundStyle(Palette.nightCoral).accessibilityHidden(true) }
            Text(value).font(.largeTitle.bold().monospacedDigit())
            Text(unit).font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .accessibilityElement(children: .combine)
    }
}

/// Whether what is shown is happening now.
@MainActor
struct LiveSignalLine: View {
    let signal: LiveSignal

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            Image(systemName: symbol).foregroundStyle(ink).accessibilityHidden(true)
            Text(signal.text).fixedSize(horizontal: false, vertical: true)
        }
        .font(.subheadline.weight(.semibold))
        .monospacedDigit()
        .accessibilityElement(children: .combine)
    }

    private var symbol: String {
        switch signal {
        case .waiting: return "applewatch.radiowaves.left.and.right"
        case .good: return "circle.fill"
        case .recovered: return "checkmark.circle.fill"
        case .lost: return "applewatch.slash"
        }
    }

    private var ink: Color {
        switch signal {
        case .waiting: return Palette.onNightFaint
        case .good: return Palette.recording
        case .recovered: return Palette.nightJade
        case .lost: return Palette.nightAmber
        }
    }
}

/// Whether the strokes reach the web page, and the way to the account when only that is missing.
@MainActor
struct LiveWebLine: View {
    let web: LiveWeb
    let onAccount: () -> Void

    var body: some View {
        if web.leadsToAccount {
            Button(action: onAccount) {
                HStack(spacing: Space.s) {
                    line
                    Image(systemName: "chevron.right").font(.footnote.weight(.bold)).accessibilityHidden(true)
                }
                .frame(minHeight: Touch.small)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            line.frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var line: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            Image(systemName: web.symbol).accessibilityHidden(true)
            Text(web.text).fixedSize(horizontal: false, vertical: true)
        }
        .font(.footnote.weight(.semibold))
        .foregroundStyle(web == .failing ? Palette.nightAmber : Palette.onNightFaint)
        .accessibilityElement(children: .combine)
    }
}
