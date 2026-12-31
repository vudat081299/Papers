import SwiftUI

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
            .roundedPicture()
            .overlay { if isChosen { shape.strokeBorder(Palette.accent, lineWidth: 4) } }
            .overlay(alignment: .topLeading) { PersonNumber(number: number, isChosen: isChosen).padding(6) }
            .contentShape(Rectangle())
    }
}

/// The same number on the frame and on the cut-out.
@MainActor
struct PersonNumber: View {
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

extension WearerPick {
    var leftToRight: [CGRect] { people.sorted { $0.midX < $1.midX } }
}
