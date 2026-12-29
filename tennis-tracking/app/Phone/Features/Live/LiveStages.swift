import SwiftUI

/// Before Start.
@MainActor
struct LiveReady: View {
    let problem: String?
    let onStart: () -> Void

    var body: some View {
        LiveStage {
            HeroTitle("Xem trực tiếp", "Cổ tay hiện ngay trên iPhone")
            if let problem {
                Notice(.warning, title: "Chưa bắt đầu được", text: problem)
            } else {
                Text("Đeo Watch rồi bấm Start. Chỉ Watch ghi, không quay video.").font(.headline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
            }
        } bottom: {
            Button(action: onStart) {
                HStack(spacing: Space.s) {
                    RecordMark()
                    Text(problem == nil ? "Start" : "Thử lại")
                }
            }
            .buttonStyle(.field)
        }
    }
}

@MainActor
struct LiveOpening: View {
    var body: some View {
        LiveStage {
            ProgressView().controlSize(.large).tint(Palette.onNight)
            HeroTitle("Xem trực tiếp", "Đang mở app trên Watch…")
        } bottom: { EmptyView() }
    }
}

/// After Stop: the last files, then the way to the session.
@MainActor
struct LiveTransfer: View {
    let state: LiveState
    let onOpen: () -> Void

    var body: some View {
        LiveStage {
            if let transfer = state.transfer { HeroTitle(transfer.detail, transfer.title) }
            if let share = state.share { ShareBar(share: share, color: Palette.nightJade, height: 10) } else { ProgressView().controlSize(.large).tint(Palette.onNight) }
            if state.strokes > 0 {
                Text("\(state.strokes) \(state.strokesCaption). Số cuối cùng tính lại từ file.").font(.headline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
            }
        } bottom: {
            if state.stage == .finished { Button("Mở buổi", action: onOpen).buttonStyle(.field) }
        }
    }
}

/// Words in the middle, one button at the bottom; next to each other on a phone on its side.
@MainActor
private struct LiveStage<Words: View, Bottom: View>: View {
    @ViewBuilder let words: Words
    @ViewBuilder let bottom: Bottom
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        let isWide = height == .compact
        let layout = isWide ? AnyLayout(HStackLayout(spacing: Space.xl)) : AnyLayout(VStackLayout(spacing: Space.l))
        layout {
            ViewThatFits(in: .vertical) {
                column
                ScrollView { column }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            bottom.frame(maxWidth: isWide ? 260 : .infinity)
        }
    }

    private var column: some View { VStack(alignment: .leading, spacing: Space.l) { words }.frame(maxWidth: .infinity, alignment: .leading) }
}
