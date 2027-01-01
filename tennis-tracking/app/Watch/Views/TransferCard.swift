import SwiftUI
import TennisCore

/// How all sessions together are on their way to the iPhone.
struct TransferCard: View {
    let status: TransferStatus
    let confirmedAt: Date?

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Group {
                if case .received = status { Label(status.title, systemImage: "checkmark").labelStyle(.row) } else { Text(status.title) }
            }
            .font(.headline)
            .foregroundStyle(status.ink)
            if let share = status.share {
                ShareBar(share: share, color: status.canSync ? Palette.faint : Palette.accent, track: Palette.muted, height: 5).padding(.vertical, 2)
            }
            Text(status.text(confirmedAt: confirmedAt)).font(.footnote).foregroundStyle(Palette.faint)
        }
        .padding(.vertical, Space.xs)
        .accessibilityElement(children: .combine)
    }
}

extension TransferStatus {
    var title: String {
        switch self {
        case .sending(let sessions, _, _): return "Đang gửi \(sessions) buổi"
        case .asking: return "Đang hỏi iPhone…"
        case .received: return "iPhone đã có đủ"
        case .apart: return "Chưa nối iPhone"
        case .locked: return "iPhone đang khoá"
        case .appMissing: return "iPhone chưa có app"
        case .phoneFull: return "iPhone hết chỗ trống"
        case .noAnswer: return "iPhone chưa trả lời"
        case .stuck: return "Chưa gửi được"
        }
    }

    var ink: Color {
        switch self {
        case .sending, .received: return Palette.good
        case .asking: return Palette.ink
        default: return Palette.warning
        }
    }

    fileprivate var share: Double? {
        switch self {
        case .sending(_, let share, _): return share
        case .apart(let share): return share
        default: return nil
        }
    }

    fileprivate func text(confirmedAt: Date?) -> String {
        switch self {
        case .sending(_, let share, let left): return Format.percent(share) + (left.map { ", " + Self.timeLeft($0) } ?? "")
        case .asking: return "Xem còn thiếu gì"
        case .received(let sessions): return "\(sessions) buổi" + (confirmedAt.map { ", lúc " + Self.moment($0) } ?? "")
        case .apart(let share): return share == nil ? "Để hai máy gần nhau" : "Để gần nhau, tự gửi tiếp"
        case .locked: return "Mở khoá iPhone một lần"
        case .appMissing: return "Cài app trên iPhone rồi bấm Đồng bộ"
        case .phoneFull: return "Dữ liệu vẫn còn trên Watch"
        case .noAnswer: return "Mở app trên iPhone rồi bấm Đồng bộ"
        case .stuck: return "Dữ liệu vẫn còn trên Watch"
        }
    }

    private static func timeLeft(_ seconds: Double) -> String {
        seconds < 60 ? "còn dưới 1 phút" : "còn chừng " + Format.spokenDuration((seconds / 60).rounded(.up) * 60)
    }

    private static func moment(_ date: Date) -> String { Calendar.current.isDateInToday(date) ? Format.time(date) : Format.dayAndTime(date) }
}
