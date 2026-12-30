import CoreGraphics
import TennisCore

/// The panel of the camera screen that tells what the app sees and hears. Everything on it is a guess of this moment.
struct SenseState: Equatable, Sendable {
    struct Row: Equatable, Sendable, Identifiable {
        let title: String
        let text: String
        /// Something was found.
        var isOn = false
        var id: String { title }
    }

    /// What was seen or heard shows for so long.
    private static let shownS = 3.0

    let options: CaptureOptions
    var isFilming = false
    /// `nil` until the first pictures.
    var report: SenseReport?

    var isOff: Bool { !options.slowsCamera && !options.looksForPlays }
    var offText: String { options.saves ? "Tiết kiệm đang bật nhưng mọi cách nhận diện đều tắt." : "Tiết kiệm đang tắt, nên app không nhận diện gì." }

    var rows: [Row] {
        guard !isOff, let report else { return [] }
        return [options.slowsCamera ? people(report) : nil, options.listens ? sound(report) : nil, options.watchesBall ? ball(report) : nil,
                options.hearsWatch ? watch(report) : nil, options.looksForPlays ? play(report) : nil, camera(report),
                report.backlog.map(waiting)].compactMap { $0 }
    }

    /// Drawn on the picture, in shares of it.
    var boxes: [CGRect] { isOff ? [] : report?.people ?? [] }
    var ballPath: [CGPoint] {
        guard !isOff, let report, let time = report.ballAt, report.now - time < Self.shownS else { return [] }
        return report.ballPath
    }

    /// All there is room for on the dark screen.
    var shortLine: String? {
        guard !isOff, let report else { return nil }
        let play = options.looksForPlays ? self.play(report).text : nil
        let somebody = options.slowsCamera && report.lookedAt != nil ? report.people.map { $0.isEmpty ? "không có người" : "có người" } : nil
        let words = [play, somebody].compactMap { $0 }.joined(separator: ", ")
        return words.isEmpty ? nil : words.prefix(1).uppercased() + words.dropFirst()
    }

    private func people(_ report: SenseReport) -> Row {
        guard let time = report.lookedAt else { return Row(title: "Người", text: "Đang tìm…") }
        guard let people = report.people else { return Row(title: "Người", text: "Tìm không được, nên giữ đủ hình") }
        let found = people.isEmpty ? "Không có người" : "Có người (\(people.count))"
        return Row(title: "Người", text: "\(found), tìm \(ago(time, report))", isOn: !people.isEmpty)
    }

    private func sound(_ report: SenseReport) -> Row {
        guard let sound = report.sound else { return Row(title: "Tiếng", text: "Chưa có tiếng nào đủ to") }
        let kind = sound.confidence.map { "\(sound.isBall ? "Bóng tennis" : "Không phải bóng"), giống \(Format.percent($0))" } ?? "Đủ to, tính là bóng"
        return Row(title: "Tiếng", text: "\(kind), \(ago(sound.t, report))", isOn: sound.isBall && report.now - sound.t < Self.shownS)
    }

    private func ball(_ report: SenseReport) -> Row {
        ballPath.isEmpty ? Row(title: "Hình", text: "Không thấy đường bóng") : Row(title: "Hình", text: "Thấy đường bóng", isOn: true)
    }

    private func watch(_ report: SenseReport) -> Row {
        guard isFilming, let until = report.swingsUntil else { return Row(title: "Watch", text: isFilming ? "Chưa gửi cú nào" : "Watch chưa ghi") }
        let late = "dữ liệu trễ \(seconds(until, report))"
        guard let swing = report.swingAt else { return Row(title: "Watch", text: "Chưa có cú nào, \(late)") }
        return Row(title: "Watch", text: "Cú gần nhất \(ago(swing, report)), \(late)", isOn: report.now - swing < options.playEndS)
    }

    private func play(_ report: SenseReport) -> Row {
        guard !report.playingBy.isEmpty else { return Row(title: "Trạng thái", text: "Đang nghỉ") }
        let sources = report.playingBy.map { source -> String in
            switch source {
            case .sound: return "tiếng"
            case .picture: return "hình"
            case .watch: return "Watch"
            }
        }
        return Row(title: "Trạng thái", text: "Đang trong pha bóng, nhờ \(sources.joined(separator: ", "))", isOn: true)
    }

    private func camera(_ report: SenseReport) -> Row {
        let rate = "\(report.framesPerSecond) hình/giây"
        guard options.slowsCamera, report.seemsEmpty else { return Row(title: "Camera", text: rate) }
        return Row(title: "Camera", text: isFilming ? "\(rate) vì sân trống" : "\(rate), nếu đang quay thì xuống \(options.emptyFPS) vì sân trống")
    }

    private func waiting(_ backlog: FilmBacklog) -> Row { Row(title: "Block", text: "\(backlog.blocks) block đang chờ, \(Format.bytes(Int64(backlog.bytes)))") }

    private func seconds(_ time: Double, _ report: SenseReport) -> String { "\(Int(max(0, report.now - time))) giây" }
    private func ago(_ time: Double, _ report: SenseReport) -> String { "cách đây \(seconds(time, report))" }
}
