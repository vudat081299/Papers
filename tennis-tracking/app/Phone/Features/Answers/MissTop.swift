import SwiftUI
import TennisCore

/// The dark top of the answers page: when the player misses forehands, or what is still missing to know it.
@MainActor
struct MissTop: View {
    let answer: MissAnswer
    let missed: MissedForehands

    var body: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            HeroTitle(MissAnswer.question, answer.headline)
            switch answer.state {
            case .waiting(let waiting): WaitingRing(waiting: waiting)
            case .found(let running, let standing):
                RateColumns(columns: [.init(title: "Đang chạy", rate: running, route: missed.running.route),
                                      .init(title: "Đã đứng lại", rate: standing, route: missed.standing.route)])
                scope
            case .noDifference(let running, let standing):
                ComparedCounts(running: running, standing: standing)
                scope
                MilestoneTrack(milestones: answer.milestones, isOnNight: true)
                Text(answer.milestones.remark).font(.footnote.weight(.medium)).foregroundStyle(Palette.onNightFaint)
            case .tooManyUnsure(let unsure, let recorded):
                UnsureShare(unsure: unsure, recorded: recorded)
                scope
            }
        }
        .padding(.horizontal, Space.page)
        .padding(.top, Space.xs)
    }

    private var scope: some View {
        Text(answer.scope).font(.footnote.weight(.medium)).foregroundStyle(Palette.onNightFaint).fixedSize(horizontal: false, vertical: true)
    }
}

@MainActor
private struct WaitingRing: View {
    let waiting: MissAnswer.Waiting

    var body: some View {
        VStack(spacing: Space.l) {
            ZStack {
                GoalRing(share: waiting.strokes.share)
                RingNumber(Format.count(waiting.strokes.done), "trên \(waiting.strokes.goal) cú").frame(maxWidth: 160)
            }
            .frame(maxWidth: 287)
            if let time = waiting.time { Text(time.text).font(.subheadline.weight(.medium)).multilineTextAlignment(.center) }
        }
        .frame(maxWidth: .infinity)
    }
}

/// How much was compared. Two equal boxes and no rate: the app has seen no difference.
@MainActor
private struct ComparedCounts: View {
    let running: Int
    let standing: Int
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: 9)) : AnyLayout(HStackLayout(spacing: 9))
        layout {
            box(running, "cú lúc chạy")
            box(standing, "cú lúc đứng")
        }
    }

    private func box(_ count: Int, _ title: String) -> some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(Format.count(count)).font(.largeTitle.bold().monospacedDigit())
            Text(title).font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
        }
        .padding(Space.l)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.nightGlass, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
        .accessibilityElement(children: .combine)
    }
}

/// The strokes nobody could judge, against how many there may be.
@MainActor
private struct UnsureShare: View {
    let unsure: Int
    let recorded: Int

    private var share: Double { Double(unsure) / Double(max(1, recorded)) }
    /// The bar ends well past both the share and the limit.
    private var end: Double { min(1, max(TennisConfig.missMaxUnsure * 3, share * 1.25)) }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            VStack(alignment: .leading, spacing: 0) {
                Text(Format.count(unsure)).font(.system(.largeTitle, weight: .bold).monospacedDigit()).foregroundStyle(Palette.nightAmber)
                Text("trên \(Format.count(recorded)) cú đã chấm là “Không rõ”").font(.subheadline.weight(.medium))
            }
            GeometryReader { proxy in
                let width = proxy.size.width
                ZStack(alignment: .leading) {
                    Capsule().fill(Palette.nightGlass).frame(height: 16)
                    Capsule().fill(Palette.nightAmber).frame(width: width * CGFloat(share / end), height: 16)
                    Capsule().fill(Palette.onNight).frame(width: 3, height: 30).offset(x: width * CGFloat(TennisConfig.missMaxUnsure / end))
                }
                .frame(height: proxy.size.height)
            }
            .frame(height: 30)
            Text("Vạch trắng: nhiều nhất \(Format.percent(TennisConfig.missMaxUnsure)) thì app mới tính.").font(.footnote.weight(.medium))
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(unsure) trên \(recorded) cú đã chấm là Không rõ, nhiều nhất được \(Format.percent(TennisConfig.missMaxUnsure))")
    }
}
