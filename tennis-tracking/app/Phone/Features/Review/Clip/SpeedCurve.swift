import SwiftUI
import TennisCore

/// Wrist speed under the picture, from the first frame of the clip to the last. It is also the timeline: dragging moves the video.
@MainActor
struct SpeedCurve: View {
    /// `nil` while it is read.
    let curve: ClipCurve?
    /// `nil` when nothing was filmed: then there is nothing to drag.
    var clip: ClipPlayer?

    var body: some View {
        VStack(spacing: 2) {
            plot
            if clip == nil, let curve, !curve.points.isEmpty { SecondsAxis(curve: curve) }
        }
        // The strip has one height for every text size.
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .accessibilityElement(children: .contain)
    }

    private var plot: some View {
        GeometryReader { proxy in
            ZStack(alignment: .topLeading) {
                if let curve {
                    CurvePicture(curve: curve, size: proxy.size)
                    if let clip { CurveNeedle(clip: clip, curve: curve, size: proxy.size) }
                    // Last, so the needle passes behind the number.
                    PeakLabel(curve: curve, size: proxy.size)
                }
            }
            .frame(width: proxy.size.width, height: proxy.size.height, alignment: .topLeading)
            .contentShape(Rectangle())
            .gesture(drag(over: proxy.size.width), including: clip == nil ? .none : .all)
        }
    }

    private func drag(over width: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 0).onChanged { value in
            guard let clip, let curve, width > 0 else { return }
            clip.scrub(to: curve.time(at: Double(value.location.x / width)))
        }
    }
}

/// The part that stays the same while the clip plays.
@MainActor
private struct CurvePicture: View {
    let curve: ClipCurve
    let size: CGSize

    /// Room above the curve for the marks of the strokes.
    private static let head: CGFloat = 18

    var body: some View {
        ZStack(alignment: .topLeading) {
            if curve.points.isEmpty {
                Text("Không có dữ liệu cổ tay ở đoạn này")
                    .font(.footnote).foregroundStyle(Palette.faint)
                    .frame(width: size.width, height: size.height)
            } else {
                let hasCompany = curve.company != nil
                Group {
                    CurveShape(curve: curve, isClosed: true).fill(Palette.jadeSoft.opacity(hasCompany ? 0.25 : 0.5))
                    if hasCompany { CompanyPicture(curve: curve) }
                    CurveShape(curve: curve, isClosed: false)
                        .stroke(Palette.jade, style: StrokeStyle(lineWidth: hasCompany ? 2.5 : 2, lineCap: .round, lineJoin: .round))
                }
                .padding(.top, Self.head)
            }
            if let own = curve.strokes.first(where: { $0.id == curve.subject }) {
                // On the side that the peak leaves free.
                Text("Cổ tay xoay")
                    .font(.caption2).foregroundStyle(Palette.faint)
                    .padding(.top, 3)
                    .frame(width: size.width, alignment: curve.share(of: own.time) < 0.4 ? .trailing : .leading)
            }
            ForEach(curve.strokes) { stroke in
                let isSubject = curve.subject == nil || stroke.id == curve.subject
                KindMark(stroke.kind, side: isSubject ? 12 : 9)
                    .opacity(isSubject ? 1 : 0.55)
                    .position(Self.place(of: stroke, on: curve, in: size))
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Đường tốc độ xoay cổ tay" + (curve.peak.map { ", đỉnh \(Format.number($0)) độ mỗi giây" } ?? "") + curve.spokenCompany)
    }

    static func place(of stroke: ClipCurve.Stroke, on curve: ClipCurve, in size: CGSize) -> CGPoint {
        let height: CGFloat = (size.height - head) * CGFloat(curve.height(of: stroke))
        return CGPoint(x: size.width * CGFloat(curve.share(of: stroke.time)), y: max(8, size.height - height - 8))
    }
}

/// The top speed next to the mark of the stroke, on the side with more room.
@MainActor
private struct PeakLabel: View {
    let curve: ClipCurve
    let size: CGSize

    var body: some View {
        if let peak = curve.peak, let own = curve.strokes.first(where: { $0.id == curve.subject }) {
            let mark = CurvePicture.place(of: own, on: curve, in: size)
            let isLeft = mark.x > size.width * 0.6
            let room: CGFloat = isLeft ? mark.x - 9 : size.width - mark.x - 9
            Text(Format.swing(peak))
                .font(.caption.weight(.semibold).monospacedDigit())
                .foregroundStyle(Palette.ink)
                .lineLimit(1).minimumScaleFactor(0.7)
                .padding(.horizontal, 3)
                .background(Palette.background, in: RoundedRectangle(cornerRadius: 4, style: .continuous))
                .frame(width: max(0, room), height: 16, alignment: isLeft ? .trailing : .leading)
                .offset(x: isLeft ? 0 : mark.x + 9, y: mark.y - 8)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }
}

/// Without a video nothing else says how long the curve is.
@MainActor
private struct SecondsAxis: View {
    let curve: ClipCurve

    var body: some View {
        HStack {
            Text(curve.ends.first)
            Spacer()
            Text(curve.ends.last)
        }
        .font(.caption2)
        .foregroundStyle(Palette.faint)
        .accessibilityHidden(true)
    }
}

/// Moves with the video, so it alone is drawn again for every frame.
@MainActor
private struct CurveNeedle: View {
    let clip: ClipPlayer
    let curve: ClipCurve
    let size: CGSize

    var body: some View {
        let x: CGFloat = size.width * CGFloat(curve.share(of: clip.time))
        Capsule().fill(Palette.ink)
            .frame(width: 2, height: size.height)
            .overlay(alignment: .bottom) { Circle().fill(Palette.ink).frame(width: 12, height: 12) }
            .offset(x: x - 1)
            .allowsHitTesting(false)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Đang xem")
            .accessibilityValue(curve.spoken(at: clip.time))
            .accessibilityAdjustableAction { clip.step($0 == .increment ? 0.1 : -0.1) }
    }
}

extension ClipCurve {
    func places(of points: [CurvePoint], in rect: CGRect) -> [CGPoint] {
        points.map { point in
            let along: CGFloat = rect.width * CGFloat(share(of: point.time))
            let up: CGFloat = rect.height * CGFloat(height(of: point.dps))
            return CGPoint(x: rect.minX + along, y: rect.maxY - up)
        }
    }
}

private struct CurveShape: Shape {
    let curve: ClipCurve
    let isClosed: Bool

    func path(in rect: CGRect) -> Path {
        let line = curve.places(of: curve.points, in: rect)
        guard let first = line.first, let last = line.last else { return Path() }
        return Path { path in
            path.addLines(line)
            guard isClosed else { return }
            path.addLine(to: CGPoint(x: last.x, y: rect.maxY))
            path.addLine(to: CGPoint(x: first.x, y: rect.maxY))
            path.closeSubpath()
        }
    }
}
