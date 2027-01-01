import Foundation
import TennisCore

/// What the devices of a session said about themselves, and what they cannot measure. Empty for sessions of earlier versions.
struct DeviceFacts: Equatable, Sendable {
    private(set) var lines: [DataQuality.Line] = []
    /// `nil` when everything the app uses was measured.
    private(set) var notMeasured: String?

    init(_ bundle: SessionBundle) {
        if let sensor = bundle.manifest?.device {
            lines += Self.sensor(sensor.worn(on: bundle.info.watchWrist))
            notMeasured = Self.missing(bundle.capabilities, from: sensor)
        }
        if let camera = bundle.film?.device { lines += Self.camera(camera) }
    }

    private static func sensor(_ device: DeviceInfo) -> [DataQuality.Line] {
        var lines = [DataQuality.Line(title: device.kind == .watch ? "Đồng hồ" : "Cảm biến", value: name(device)),
                     DataQuality.Line(title: "Vị trí đeo", value: place(device.placement))]
        if let turn = device.channel(.rotation) {
            if let rate = turn.rateHz { lines.append(.init(title: "Số mẫu mỗi giây", value: Format.number(rate))) }
            if let limit = turn.limit { lines.append(.init(title: "Trần đo tốc độ xoay", value: Format.swing(limit))) }
        }
        return lines
    }

    private static func camera(_ device: DeviceInfo) -> [DataQuality.Line] {
        var lines = [DataQuality.Line(title: "Máy quay", value: name(device))]
        if let video = device.channel(.video) {
            let picture = [video.limit.map { "\(Int($0))p" }, video.rateHz.map { "\(Format.number($0)) hình mỗi giây" }].compactMap { $0 }
            if !picture.isEmpty { lines.append(.init(title: "Video", value: picture.joined(separator: ", "))) }
        }
        return lines
    }

    private static func name(_ device: DeviceInfo) -> String {
        let words = [device.maker, device.model].compactMap { $0 }
        return words.isEmpty ? "không rõ đời máy" : words.joined(separator: " ")
    }

    private static func place(_ placement: DeviceInfo.Placement) -> String {
        switch placement {
        case .rightWrist: return "cổ tay phải"
        case .leftWrist: return "cổ tay trái"
        case .racketHandle: return "cán vợt"
        case .tripod: return "chân máy"
        case .other: return "không rõ"
        }
    }

    private static func missing(_ capabilities: Capabilities, from device: DeviceInfo) -> String? {
        func lacks(_ capability: Capability) -> Bool { capabilities.state(capability) == .notMeasured }
        var parts: [String] = []
        if lacks(.strokes) { parts.append("tốc độ xoay, nên app không tìm được cú") } else if lacks(.kinds) { parts.append("đủ để app đoán loại cú") }
        if lacks(.heart) { parts.append("nhịp tim") }
        guard !parts.isEmpty else { return nil }
        return "\(device.kind == .watch ? "Watch" : "Cảm biến") này không đo \(parts.joined(separator: "; không đo "))."
    }
}
