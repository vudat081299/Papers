import SwiftUI
import TennisCore

/// Something the wearer should know, in a few words. What it means and what to do is said on the iPhone, see `WatchTroubles`.
struct Caution: Identifiable {
    let severity: Severity
    let title: String
    /// Only for what the iPhone may not hear of: why the Watch does not record.
    var text: String?
    /// On a dial, where the title would be too long.
    var brief: String?
    /// Worth colouring the screen during play.
    var isAlarm = false
    /// What an alarm looks like.
    var symbol: String?
    /// `nil` when it goes away only with its cause.
    var dismiss: (() -> Void)?

    var id: String { title }
    var short: String { brief ?? title }
}

extension WatchModel.PhoneNote {
    var text: String {
        switch self {
        case .paused: return "iPhone tạm dừng"
        case .playsOn: return "iPhone không quay"
        case .moved: return "iPhone bị xê dịch"
        case .absent: return "Không có video"
        }
    }

    /// On a dial, beside `symbol`.
    var short: String {
        switch self {
        case .paused: return "Tạm dừng"
        case .playsOn: return "Không quay"
        case .moved: return "Bị xê dịch"
        case .absent: return "Không video"
        }
    }

    var symbol: String {
        switch self {
        case .paused: return "pause.fill"
        case .playsOn, .absent: return "video.slash.fill"
        case .moved: return "iphone"
        }
    }
}

extension WatchModel {
    /// Before play, most pressing first.
    var readyCautions: [Caution] {
        var cautions = [problemCaution].compactMap { $0 }
        if device.isStorageLow, problem != .storageLow {
            cautions.append(Caution(severity: .warning, title: RecorderProblem.storageLow.title))
        }
        if device.isBatteryLow, problem != .batteryLow {
            cautions.append(Caution(severity: .warning, title: "Pin yếu"))
        }
        if isOnWrongWrist {
            cautions.append(Caution(severity: .warning, title: "Khác tay cầm vợt", brief: Self.otherWrist))
        }
        return cautions + [noticeCaution].compactMap { $0 }
    }

    private static let otherWrist = "Khác tay"

    /// During play, worst first.
    var recordingCautions: [Caution] {
        issues.map(caution) + [noticeCaution].compactMap { $0 }
    }

    var problemCaution: Caution? {
        problem.map { Caution(severity: .error, title: $0.title, text: $0.message, dismiss: dismissProblem) }
    }

    var noticeCaution: Caution? {
        notice.map { Caution(severity: .info, title: "Thông báo", text: $0, dismiss: dismissNotice) }
    }

    private func caution(_ issue: RecordingIssue) -> Caution {
        let (severity, title): (Severity, String)
        var (symbol, brief): (String?, String?) = (nil, nil)
        switch issue {
        case .noSamples: (severity, title) = (.error, "Không đo được")
        case .camera(.paused), .camera(.stopped): (severity, title, symbol) = (.error, "iPhone ngừng", "iphone.slash")
        case .camera(.silent): (severity, title, symbol) = (.warning, "Mất iPhone", "iphone.slash")
        case .batteryLow: (severity, title, symbol) = (.warning, device.battery.map { "Pin \(Format.percent($0))" } ?? "Pin yếu", "battery.25")
        case .slowSamples: (severity, title) = (.warning, "Thiếu mẫu")
        case .gaps: (severity, title) = (.warning, "Có khoảng trống")
        case .otherWrist: (severity, title, brief) = (.warning, "Khác tay cầm vợt", Self.otherWrist)
        }
        return Caution(severity: severity, title: title, brief: brief, isAlarm: issue.isAlarm, symbol: symbol)
    }
}

struct CautionView: View {
    let caution: Caution

    var body: some View {
        VStack(spacing: 0) {
            if let text = caution.text {
                Notice(caution.severity, title: caution.title, text: text)
            } else {
                Notice(caution.severity, text: caution.title)
            }
            if let dismiss = caution.dismiss {
                Button("Đã hiểu", action: dismiss).buttonStyle(.text)
            }
        }
    }
}
