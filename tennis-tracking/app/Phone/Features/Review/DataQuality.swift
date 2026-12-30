import Foundation
import TennisCore

/// How far the numbers of a session can be trusted: the measured facts, and the ones the player should know about.
struct DataQuality: Sendable {
    struct Line: Identifiable, Equatable, Sendable {
        let title: String
        let value: String
        var id: String { title }
    }

    /// Feature W2 of the spec asks for this much of the samples.
    private static let enoughSamples = 0.99
    /// With less than this the places on the court are mostly guesses between sightings.
    private static let enoughSeen = 0.8

    private(set) var lines: [Line] = []
    private(set) var concerns: [String] = []
    /// The player can check the clocks on three strokes.
    let hasUnverifiedClocks: Bool
    let devices: DeviceFacts

    init(_ bundle: SessionBundle) {
        hasUnverifiedClocks = bundle.hasVideo && bundle.sync?.status == .unverified
        devices = DeviceFacts(bundle)
        if let reason = bundle.work.stopReason { concerns.append(reason) }
        watch(bundle)
        if bundle.hasVideo { video(bundle) }
        if let version = bundle.strokes?.modelVersion { add("Bản đoán loại cú", version == "none" ? "chưa có, bạn tự chọn loại" : version) }
    }

    private mutating func add(_ title: String, _ value: String, concern: String? = nil) {
        lines.append(Line(title: title, value: value))
        if let concern { concerns.append(concern) }
    }

    private mutating func watch(_ bundle: SessionBundle) {
        if !bundle.info.measuresSwing { concerns.append(HandText.noSwingSpeed) }
        guard let manifest = bundle.manifest else { return }
        let share = manifest.completeness
        add("Mẫu từ Watch", share.map { "đủ \(Format.number($0 * 100, digits: 1))%" } ?? "\(manifest.sampleCount) mẫu",
            concern: (share ?? 1) < Self.enoughSamples ? "Watch gửi thiếu mẫu, nên có thể sót cú." : nil)
        let lost: Double = manifest.gaps.reduce(0) { $0 + $1.seconds }
        add("Khoảng trống", manifest.gaps.isEmpty ? "không có" : "\(manifest.gaps.count) chỗ, tổng \(Format.number(lost, digits: 1)) giây",
            concern: manifest.gaps.isEmpty ? nil : "Dữ liệu cổ tay có chỗ bị trống. Cú đánh trong đó không được tính.")
        // Lost, not unmeasured: `DeviceFacts` speaks of what the device cannot do.
        if manifest.device != nil, bundle.capabilities.state(.heart) == .lost { add("Nhịp tim", "không nhận được số nào") }
    }

    private mutating func video(_ bundle: SessionBundle) {
        let work = bundle.work
        add("Khung hình bị rớt", "\(work.droppedFrames)")
        add("Khớp giờ hai máy", Self.text(bundle.sync), concern: Self.concern(bundle.sync))
        if let calibration = bundle.calibrations.last(where: \.hasLines) {
            add("Chỗ đặt máy", Self.places(bundle), concern: bundle.standingDoubt)
            add("Đánh dấu vạch sân", LinesFit(calibration).detail)
            if let missing = MissingGround(calibration) { concerns.append(missing.title + ". Buổi sau: " + missing.turn.lowercased() + ".") }
            if bundle.calibrations.contains(where: { !$0.hasLines }), bundle.frames.contains(where: { bundle.calibration(at: $0) == nil }) {
                concerns.append("Máy quay đã đổi chỗ mà chưa đánh dấu lại vạch, nên một đoạn không có chỗ đứng.")
            }
        }
        if work.unreadableFrames > 0 {
            add("Khung hình không đọc được", "\(work.unreadableFrames)", concern: "Một số khung hình không đọc được, nên có thể thiếu chỗ đứng.")
        }
        if !bundle.positions.isEmpty {
            let seen = Double(bundle.positions.filter(\.seen).count) / Double(bundle.positions.count)
            add("Thấy bạn trong hình", Format.percent(seen) + " số khung đã xem",
                concern: seen < Self.enoughSeen ? "Nhiều đoạn không thấy bạn trong hình, nên chỗ đứng có thể thiếu." : nil)
        }
        if work.reducedDetail { concerns.append("Máy nóng khi phân tích nên app xem ít khung hơn quanh mỗi cú; tốc độ chạy có thể thô hơn.") }
    }

    /// The phone may have been carried from one place to the other.
    private static func places(_ bundle: SessionBundle) -> String {
        let places = Set(bundle.calibrations.filter(\.hasLines).map(\.cameraPlace))
        return CameraPlace.allCases.filter(places.contains).map { $0 == .corner ? "sau góc sân" : "ở lưới" }.joined(separator: " và ")
    }

    private static func concern(_ sync: SyncRecord?) -> String? {
        switch sync?.status {
        case .ok: return nil
        case .unverified: return "Giờ hai máy đã khớp nhưng chưa được kiểm."
        case .failed, .none: return "Chưa khớp được giờ hai máy, nên chưa có hình và chỗ đứng."
        }
    }

    private static func text(_ sync: SyncRecord?) -> String {
        guard let sync else { return "chưa làm" }
        if sync.isManual {
            guard let error = sync.holdoutErrorS else { return "bằng tay, một cú, chưa kiểm lại" }
            return "bằng tay, \(sync.status == .ok ? "hai cú lệch" : "chưa kiểm được, hai cú lệch") \(Format.number(error * 1000)) ms"
        }
        switch sync.status {
        case .ok: return sync.holdoutErrorS.map { "tốt, lệch \(Format.number($0 * 1000)) ms" } ?? "tốt"
        case .unverified: return sync.anchors.isEmpty ? "theo nhịp cú đánh, chưa kiểm lại" : "theo vỗ tay, chưa kiểm lại"
        case .failed: return "chưa khớp"
        }
    }
}
