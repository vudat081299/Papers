import SwiftUI

/// The frame with everyone on it numbered from left to right.
@MainActor
struct WearerPicture: View {
    let pick: WearerPick

    var body: some View {
        if let still = pick.still {
            GeometryReader { proxy in
                let scale = proxy.size.width / CGFloat(still.image.width)
                ZStack(alignment: .topLeading) {
                    Image(decorative: still.image, scale: 1).resizable()
                    ForEach(Array(pick.leftToRight.enumerated()), id: \.offset) { index, box in frame(index + 1, box, scale) }
                    if let chosen = pick.chosen { arrow(at: chosen, scale) }
                }
                .contentShape(Rectangle())
                .onTapGesture { pick.tap(CGPoint(x: $0.x / scale, y: $0.y / scale), slack: 22 / scale) }
            }
            .aspectRatio(CGFloat(still.image.width) / CGFloat(still.image.height), contentMode: .fit)
        } else {
            Group {
                if pick.stage == .failed {
                    Text("Không đọc được hình ở lúc này. Thử tiến hoặc lùi vài giây.")
                        .font(.subheadline).multilineTextAlignment(.center).foregroundStyle(.white).padding(Space.l)
                } else {
                    ProgressView().tint(.white)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .aspectRatio(16 / 9, contentMode: .fit)
        }
    }

    /// Never smaller than a finger, however far away the player is.
    private func frame(_ number: Int, _ box: CGRect, _ scale: CGFloat) -> some View {
        let isChosen = pick.chosen == WearerPick.foot(box)
        let shape = RoundedRectangle(cornerRadius: Radius.bar, style: .continuous)
        return shape
            .strokeBorder(.black.opacity(0.4), lineWidth: isChosen ? 6 : 4)
            .overlay { shape.strokeBorder(isChosen ? Palette.ball : .white, lineWidth: isChosen ? 4 : 2) }
            .overlay(alignment: .top) { PersonNumber(number: number, isChosen: isChosen).offset(y: -26) }
            .frame(width: max(26, box.width * scale + 10), height: max(Touch.small, box.height * scale + 10))
            .position(x: box.midX * scale, y: box.midY * scale)
            .accessibilityHidden(true)
    }

    private func arrow(at foot: CGPoint, _ scale: CGFloat) -> some View {
        Image(systemName: "arrowtriangle.up.fill")
            .font(.title3)
            .foregroundStyle(Palette.ball)
            .shadow(color: .black.opacity(0.6), radius: 2)
            .position(x: foot.x * scale, y: foot.y * scale + 16)
            .accessibilityHidden(true)
    }
}

/// Everyone cut out of the picture and enlarged: on the far side a player is only a few points high.
@MainActor
struct WearerFaces: View {
    let pick: WearerPick
    @ScaledMetric private var width: CGFloat

    init(pick: WearerPick, width: CGFloat) {
        self.pick = pick
        _width = ScaledMetric(wrappedValue: width)
    }

    var body: some View {
        switch pick.stage {
        case .opening, .searching: searching
        case .ready: if let still = pick.still, !pick.people.isEmpty { faces(in: still.image) }
        case .failed: EmptyView()
        }
    }

    private func faces(in picture: CGImage) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: Space.m) {
                ForEach(Array(pick.leftToRight.enumerated()), id: \.offset) { index, box in
                    let foot = WearerPick.foot(box)
                    Button { pick.choose(foot) } label: { face(index + 1, box, in: picture, isChosen: pick.chosen == foot) }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Người \(index + 1), ở \(side(of: box, in: picture)) hình")
                        .accessibilityAddTraits(pick.chosen == foot ? .isSelected : [])
                }
            }
        }
    }

    /// As high as the faces, so nothing below moves when they come.
    private var searching: some View {
        HStack(spacing: Space.m) {
            RoundedRectangle(cornerRadius: Radius.court, style: .continuous).fill(Palette.sunken)
                .frame(width: width, height: width * 4 / 3)
                .overlay { ProgressView() }
            Text("Đang tìm người trong hình").font(.subheadline).foregroundStyle(Palette.faint)
        }
        .accessibilityElement(children: .combine)
    }

    private func side(of box: CGRect, in picture: CGImage) -> String {
        let share = box.midX / CGFloat(picture.width)
        return share < 0.4 ? "bên trái" : share > 0.6 ? "bên phải" : "giữa"
    }

    private func face(_ number: Int, _ box: CGRect, in picture: CGImage, isChosen: Bool) -> some View {
        let shape = RoundedRectangle(cornerRadius: Radius.court, style: .continuous)
        return Color.black
            .overlay {
                if let cut = picture.cropping(to: box.insetBy(dx: -box.width * 0.2, dy: -box.height * 0.08)) {
                    Image(decorative: cut, scale: 1).resizable().aspectRatio(contentMode: .fit)
                }
            }
            .frame(width: width, height: width * 4 / 3)
            .clipShape(shape)
            .overlay { if isChosen { shape.strokeBorder(Palette.accent, lineWidth: 4) } }
            .overlay(alignment: .topLeading) { PersonNumber(number: number, isChosen: isChosen).padding(6) }
            .contentShape(Rectangle())
    }
}

/// The same number on the frame and on the cut-out.
@MainActor
private struct PersonNumber: View {
    let number: Int
    let isChosen: Bool

    var body: some View {
        Text("\(number)")
            .font(.system(size: 14, weight: .bold))
            .foregroundStyle(isChosen ? Palette.onBall : .black)
            .frame(width: 22, height: 22)
            .background(isChosen ? Palette.ball : .white, in: Circle())
    }
}

private extension WearerPick {
    var leftToRight: [CGRect] { people.sorted { $0.midX < $1.midX } }
}
