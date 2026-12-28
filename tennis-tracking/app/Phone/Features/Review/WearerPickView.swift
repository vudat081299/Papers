import SwiftUI
import TennisCore

/// "Which one is you?" on every frame where the app lost the wearer, one after another.
@MainActor
struct WearerPickView: View {
    @State private var pick: WearerPick
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, url: URL, places: [Double]) {
        _pick = State(initialValue: WearerPick(review: model, url: url, places: places))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    picture
                    VStack(spacing: 12) {
                        if pick.places.count > 1 { Text("Chỗ \(pick.index + 1) trên \(pick.places.count)").font(.headline) }
                        Text("Chạm vào người đeo Watch. Nếu không có khung vàng quanh bạn, hãy chạm vào chỗ hai bàn chân.")
                            .font(.subheadline).foregroundStyle(.secondary)
                        if pick.isOffGround { Notice(level: .warning, text: "Chỗ này không nằm trên mặt sân. Hãy chạm vào hai bàn chân.") }
                        HStack(spacing: 20) {
                            Button("Lùi 10 giây", systemImage: "gobackward.10") { pick.move(-10) }.disabled(!pick.canGoBack)
                            Button("Lùi 1 giây", systemImage: "gobackward") { pick.move(-1) }.disabled(!pick.canGoBack)
                            Spacer()
                            Text(Format.clock(pick.time - pick.review.videoStart)).monospacedDigit()
                            Spacer()
                            Button("Tiến 1 giây", systemImage: "goforward") { pick.move(1) }
                            Button("Tiến 10 giây", systemImage: "goforward.10") { pick.move(10) }
                        }
                        .labelStyle(.iconOnly)
                        .font(.title3)
                        .frame(minHeight: Theme.minTouch)
                        Button("Đây là tôi") { Task { await pick.confirm() } }.buttonStyle(.primary).disabled(pick.chosen == nil)
                        Button("Tôi không có trong hình") { Task { await pick.answerAbsent() } }
                            .frame(minHeight: Theme.minTouch)
                    }
                    .padding(.horizontal, 16)
                }
            }
            .navigationTitle("Đâu là bạn?")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(pick.hasReplies ? "Lưu và để sau" : "Để sau") { Task { await pick.finish() } } } }
        }
        // Answers already given are kept through the button, not lost with a swipe.
        .interactiveDismissDisabled(pick.hasReplies)
        .task(id: [Double(pick.index), pick.time]) { await pick.load() }
        .onChange(of: pick.isDone) { dismiss() }
    }

    @ViewBuilder private var picture: some View {
        if let still = pick.still {
            GeometryReader { proxy in
                let scale = proxy.size.width / CGFloat(still.image.width)
                ZStack(alignment: .topLeading) {
                    Image(decorative: still.image, scale: 1).resizable()
                    ForEach(Array(pick.people.enumerated()), id: \.offset) { index, box in
                        let isChosen = pick.chosen == WearerPick.foot(box)
                        RoundedRectangle(cornerRadius: 4)
                            .strokeBorder(isChosen ? Color.green : .yellow, lineWidth: isChosen ? 4 : 2)
                            .frame(width: max(8, box.width * scale), height: max(8, box.height * scale))
                            .position(x: box.midX * scale, y: box.midY * scale)
                            .accessibilityElement()
                            .accessibilityLabel("Người thứ \(index + 1), ở \(box.midX < CGFloat(still.image.width) / 2 ? "bên trái" : "bên phải") hình")
                            .accessibilityAddTraits(isChosen ? [.isButton, .isSelected] : .isButton)
                            .accessibilityAction { pick.choose(WearerPick.foot(box)) }
                    }
                    if let chosen = pick.chosen {
                        Image(systemName: "arrowtriangle.down.fill").foregroundStyle(.green).shadow(radius: 2)
                            .position(x: chosen.x * scale, y: chosen.y * scale - 8)
                            .accessibilityHidden(true)
                    }
                }
                .contentShape(Rectangle())
                .onTapGesture { pick.tap(CGPoint(x: $0.x / scale, y: $0.y / scale), slack: 22 / scale) }
            }
            .aspectRatio(CGFloat(still.image.width) / CGFloat(still.image.height), contentMode: .fit)
        } else {
            Group {
                if pick.hasFailed { ContentUnavailableView("Không đọc được hình ở lúc này", systemImage: "photo.badge.exclamationmark") } else { ProgressView() }
            }
            .frame(maxWidth: .infinity)
            .aspectRatio(16 / 9, contentMode: .fit)
        }
    }
}
