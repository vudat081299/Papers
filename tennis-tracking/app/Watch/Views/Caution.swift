import SwiftUI
import TennisCore

/// Something the wearer should know: a few words for a glance, the whole sentence one tap or one page away.
struct Caution: Identifiable {
    let severity: Severity
    let title: String
    let text: String
    /// Worth colouring the screen during play.
    var isAlarm = false
    /// `nil` when it goes away only with its cause.
    var dismiss: (() -> Void)?

    var id: String { title }
}

extension WatchModel {
    /// Before play, most pressing first.
    var readyCautions: [Caution] {
        var cautions = [problemCaution].compactMap { $0 }
        if device.isStorageLow, problem != .storageLow {
            cautions.append(Caution(severity: .warning, title: RecorderProblem.storageLow.title, text: RecorderProblem.storageLow.message))
        }
        if device.isBatteryLow, problem != .batteryLow {
            cautions.append(Caution(severity: .warning, title: "Pin yếu", text: "Nên sạc thêm trước khi chơi. Dưới 10% thì không bắt đầu ghi được."))
        }
        if isOnWrongWrist {
            cautions.append(Caution(severity: .warning, title: "Khác tay cầm vợt", text: HandText.otherWrist + " " + HandText.howToChange))
        }
        return cautions + [noticeCaution].compactMap { $0 }
    }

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
        let progress = recording?.progress ?? RecordingProgress()
        let (severity, title, text): (Severity, String, String)
        switch issue {
        case .noSamples:
            (severity, title) = (.error, "Không đo được")
            text = "Watch không nhận được chuyển động. Nếu nửa phút nữa vẫn báo, bấm Stop rồi Start lại."
        case .camera(.paused(let reason)):
            (severity, title) = (.error, "iPhone ngừng")
            text = "iPhone tạm ngừng quay: \(reason). Watch vẫn ghi."
        case .camera(.stopped(let reason)):
            (severity, title) = (.error, "iPhone ngừng")
            text = reason + " Watch vẫn ghi."
        case .camera(.silent):
            (severity, title) = (.warning, "Mất iPhone")
            text = "Chưa biết iPhone còn quay không. Watch vẫn ghi."
        case .batteryLow:
            (severity, title) = (.warning, device.battery.map { "Pin \(Format.percent($0))" } ?? "Pin yếu")
            text = "Hết pin thì Watch ngừng ghi. Phần đã ghi vẫn còn."
        case .slowSamples:
            (severity, title) = (.warning, "Thiếu mẫu")
            text = "Chỉ \(Format.number(progress.rateHz)) mẫu/giây, cần \(Format.number(TennisConfig.sampleRate))."
        case .gaps:
            (severity, title) = (.warning, "Có khoảng trống")
            text = "\(progress.gapCount) đoạn không có số đo, tổng \(Format.number(progress.gapSeconds, digits: 1)) giây."
        case .otherWrist:
            (severity, title, text) = (.warning, "Khác tay cầm vợt", HandText.otherWrist)
        }
        return Caution(severity: severity, title: title, text: text, isAlarm: issue.isAlarm)
    }
}

struct CautionView: View {
    let caution: Caution

    var body: some View {
        VStack(spacing: 0) {
            Notice(caution.severity, title: caution.title, text: caution.text)
            if let dismiss = caution.dismiss {
                Button("Đã hiểu", action: dismiss).buttonStyle(.text)
            }
        }
    }
}
