// How sure Apple's person detector is on frames of the rendered video, by the way the picture is cut.
// Usage: probe <session folder with truth.json>
import AVFoundation
import CoreImage
import Vision

struct Truth: Decodable { var frames_start: Double; var path: [[Double]] }
let folder = URL(fileURLWithPath: CommandLine.arguments[1])
let truth = try JSONDecoder().decode(Truth.self, from: Data(contentsOf: folder.appendingPathComponent("truth.json")))
/// Time of the frame and whether the app found the player in it.
let frames: [(Double, Int)] = [(12431.02, 0), (12431.62, 0), (12431.95, 1), (12432.95, 1), (12435.22, 1), (12435.58, 0), (12438.55, 1), (12438.68, 1), (12442.85, 1), (12447.55, 1), (12451.12, 1), (12452.95, 1), (12460.08, 0), (12460.32, 0), (12460.92, 0), (12464.25, 1), (12464.55, 1), (12467.72, 1), (12468.05, 0), (12468.18, 1), (12468.38, 1), (12470.85, 0), (12470.98, 0), (12471.12, 0), (12471.45, 1), (12471.62, 0), (12471.92, 0), (12471.95, 0), (12472.32, 0), (12474.75, 1), (12478.58, 1), (12478.65, 1), (12481.92, 0), (12482.35, 0), (12489.12, 0), (12489.32, 1), (12489.42, 1), (12492.32, 1), (12492.58, 0), (12492.68, 1), (12492.82, 0), (12496.45, 1), (12496.55, 0), (12502.45, 1), (12503.68, 1), (12506.48, 1), (12506.85, 0), (12507.15, 0), (12507.28, 0), (12507.35, 0), (12509.78, 1), (12510.18, 0), (12511.55, 0), (12511.65, 0), (12511.95, 0), (12512.35, 0), (12514.82, 0), (12514.88, 0), (12515.15, 1), (12515.18, 1), (12518.98, 1), (12523.38, 1), (12524.08, 1), (12524.18, 0), (12524.45, 1), (12528.22, 1), (12533.35, 0), (12533.55, 1), (12533.98, 0), (12534.02, 0), (12535.45, 1), (12537.92, 1), (12548.45, 1), (12549.08, 0), (12549.25, 0), (12549.58, 0), (12553.25, 0), (12553.88, 0), (12554.08, 1), (12554.18, 1)]
let context = CIContext()
let generator = AVAssetImageGenerator(asset: AVURLAsset(url: folder.appendingPathComponent("video.mov")))
generator.requestedTimeToleranceBefore = .zero; generator.requestedTimeToleranceAfter = .zero
let full = CGRect(x: 0, y: 0, width: 1920, height: 1080)
let tilt = 9 * Double.pi / 180

func person(_ t: Double) -> (x: Double, y: Double, foot: CGPoint, height: Double) {
    let i = max(1, truth.path.firstIndex { $0[0] >= t } ?? truth.path.count - 1)
    let (a, b) = (truth.path[i - 1], truth.path[i]), w = (t - a[0]) / (b[0] - a[0])
    let x = a[1] + w * (b[1] - a[1]), y = a[2] + w * (b[2] - a[2])
    func pixel(_ z: Double) -> CGPoint {
        let d = x + 6, h = z - 3, f = d * cos(tilt) - h * sin(tilt), u = h * cos(tilt) + d * sin(tilt)
        return CGPoint(x: 960 + 1000 * (y - 5.485) / f, y: 540 - 1000 * u / f)
    }
    let foot = pixel(0)
    return (x, y, foot, foot.y - pixel(1.78).y)
}

func around(_ foot: CGPoint, _ tall: Double, _ factor: Double, _ least: Double) -> CGRect {
    let height = min(1080, max(least, tall * factor)), width = min(1920, max(least * 1.25, height * 1.25))
    return CGRect(x: min(max(0, foot.x - width / 2), 1920 - width), y: min(max(0, foot.y - tall / 2 - height / 2), 1080 - height), width: width, height: height).integral
}

func cut(_ image: CIImage, _ area: CGRect, target: Double, mirrored: Bool = false) -> CGImage {
    let scale = max(1, target / area.height)
    var crop = image.cropped(to: CGRect(x: area.minX, y: 1080 - area.maxY, width: area.width, height: area.height))
        .transformed(by: CGAffineTransform(translationX: -area.minX, y: -(1080 - area.maxY))).transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    if mirrored { crop = crop.transformed(by: CGAffineTransform(scaleX: -1, y: 1)).transformed(by: CGAffineTransform(translationX: crop.extent.width, y: 0)) }
    return context.createCGImage(crop, from: crop.extent)!
}

/// Best confidence, and how far below the true foot point the box ends, in pixels of the video.
func rectangles(_ image: CGImage, _ area: CGRect, _ foot: CGPoint, revision: Int) -> String {
    let request = VNDetectHumanRectanglesRequest(); request.upperBodyOnly = false; request.revision = revision
    try? VNImageRequestHandler(cgImage: image).perform([request])
    guard let best = request.results?.max(by: { $0.confidence < $1.confidence }) else { return "none" }
    return String(format: "%.2f/%+.0f", best.confidence, area.minY + (1 - best.boundingBox.minY) * area.height - foot.y)
}

func ankles(_ image: CGImage, _ area: CGRect, _ foot: CGPoint) -> String {
    let request = VNDetectHumanBodyPoseRequest()
    try? VNImageRequestHandler(cgImage: image).perform([request])
    guard let best = request.results?.max(by: { $0.confidence < $1.confidence }) else { return "none" }
    let low = [VNHumanBodyPoseObservation.JointName.leftAnkle, .rightAnkle].compactMap { try? best.recognizedPoint($0) }.filter { $0.confidence > 0.2 }.map(\.location.y).min()
    return String(format: "%.2f/", best.confidence) + (low.map { String(format: "%+.0f", area.minY + (1 - $0) * area.height - foot.y) } ?? "-")
}

print("PROBE t seen x y height | app2.2 r1 | f1.4 | f3.2 | whole | mirrored | target480 | pose")
for (t, seen) in frames {
    let who = person(t)
    guard let frame = try? await generator.image(at: CMTime(seconds: t - truth.frames_start, preferredTimescale: 6000)).image else { print("PROBE \(t) unreadable"); continue }
    let image = CIImage(cgImage: frame), usual = around(who.foot, who.height, 2.2, 400), tight = around(who.foot, who.height, 1.4, 200), wide = around(who.foot, who.height, 3.2, 400)
    let main = cut(image, usual, target: 960)
    print(String(format: "PROBE %.2f %d %.2f %.2f %.0f | ", t, seen, who.x, who.y, who.height) + [
        rectangles(main, usual, who.foot, revision: 2), rectangles(main, usual, who.foot, revision: 1),
        rectangles(cut(image, tight, target: 960), tight, who.foot, revision: 2), rectangles(cut(image, wide, target: 960), wide, who.foot, revision: 2),
        rectangles(frame, full, who.foot, revision: 2), rectangles(cut(image, usual, target: 960, mirrored: true), usual, who.foot, revision: 2),
        rectangles(cut(image, usual, target: 480), usual, who.foot, revision: 2), ankles(main, usual, who.foot)].joined(separator: " | "))
}
