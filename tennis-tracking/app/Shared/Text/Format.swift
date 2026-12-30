import Foundation

enum Format {
    static let vietnamese = Locale(identifier: "vi_VN")

    static func day(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = vietnamese
        formatter.dateFormat = "EEEE, d MMMM"
        let text = formatter.string(from: date)
        return text.prefix(1).uppercased() + text.dropFirst()
    }

    static func shortDay(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = vietnamese
        formatter.dateFormat = "d/M"
        return formatter.string(from: date)
    }

    static func time(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = vietnamese
        formatter.dateFormat = "HH:mm"
        return formatter.string(from: date)
    }

    static func dayAndTime(_ date: Date) -> String { "\(shortDay(date)), \(time(date))" }

    /// "20 phút trước", for something the player did.
    static func ago(_ date: Date, now: Date) -> String {
        let minutes = Int(max(0, now.timeIntervalSince(date)) / 60)
        if minutes < 1 { return "vừa xong" }
        if minutes < 60 { return "\(minutes) phút trước" }
        return minutes < 24 * 60 ? "\(minutes / 60) giờ trước" : "\(minutes / (24 * 60)) ngày trước"
    }

    /// 75 becomes "1:15"; 3,675 becomes "1:01:15".
    static func clock(_ seconds: Double) -> String {
        guard seconds.isFinite else { return "–" }
        let total = Int(max(0, seconds).rounded(.down))
        let (h, m, s) = (total / 3600, total / 60 % 60, total % 60)
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, s) : String(format: "%d:%02d", m, s)
    }

    static func spokenDuration(_ seconds: Double) -> String {
        let total = Int(max(0, seconds).rounded())
        if total < 60 { return "\(total) giây" }
        let minutes = Int((Double(total) / 60).rounded())
        if minutes < 60 { return "\(minutes) phút" }
        return minutes % 60 == 0 ? "\(minutes / 60) giờ" : "\(minutes / 60) giờ \(minutes % 60) phút"
    }

    /// With the seconds while they matter: 142 becomes "2 phút 22 giây". From ten minutes on as `spokenDuration`.
    static func exactDuration(_ seconds: Double) -> String {
        let total = Int(max(0, seconds).rounded())
        guard (60..<600).contains(total), total % 60 != 0 else { return spokenDuration(seconds) }
        return "\(total / 60) phút \(total % 60) giây"
    }

    static func number(_ value: Double, digits: Int = 0) -> String {
        guard value.isFinite else { return "–" }
        let formatter = NumberFormatter()
        formatter.locale = vietnamese
        formatter.numberStyle = .decimal
        formatter.minimumFractionDigits = digits
        formatter.maximumFractionDigits = digits
        return formatter.string(from: NSNumber(value: value)) ?? "\(value)"
    }

    /// 1062 becomes "1.062".
    static func count(_ value: Int) -> String { number(Double(value)) }
    static func percent(_ fraction: Double) -> String { number(fraction * 100) + "%" }
    static func swing(_ dps: Double) -> String { number(dps) + " °/s" }
    static func metres(_ value: Double) -> String { number(value, digits: 1) + " m" }

    static func bytes(_ count: Int64) -> String {
        let gigabytes = Double(count) / 1_000_000_000
        if gigabytes >= 1 { return number(gigabytes, digits: 1) + " GB" }
        return number(Double(count) / 1_000_000) + " MB"
    }

    static func depth(_ metres: Double) -> String {
        if metres <= 0 { return "Trong sân \(self.metres(-metres))" }
        return "Sau vạch cuối \(self.metres(metres))"
    }
}
