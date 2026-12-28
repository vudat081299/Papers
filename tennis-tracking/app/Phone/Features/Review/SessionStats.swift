import Foundation
import TennisCore

/// The numbers a session begins with, the same on the list and on its own screen.
enum SessionStats {
    /// `results`: `nil` until they are read. A percentage only once there are enough of them.
    static func all(strokes: Int?, results: OutcomeTally?, seconds: Double) -> [Stat] {
        var stats: [Stat] = []
        if let strokes { stats.append(Stat(name: "Cú", value: "\(strokes)")) }
        if let results, results.total > 0 {
            if let share = results.shareIn {
                stats.append(Stat(name: "Vào sân", value: Format.number(share * 100), unit: "%"))
            } else {
                stats.append(Stat(name: "Có kết quả", value: "\(results.recorded)", unit: "cú"))
            }
        }
        if seconds > 0 { stats.append(length(seconds)) }
        return stats
    }

    private static func length(_ seconds: Double) -> Stat {
        let minutes = Int((seconds / 60).rounded())
        if seconds < 60 { return Stat(name: "Thời gian", value: "\(Int(seconds.rounded()))", unit: "giây") }
        if minutes < 60 { return Stat(name: "Thời gian", value: "\(minutes)", unit: "phút") }
        return Stat(name: "Thời gian", value: String(format: "%d:%02d", minutes / 60, minutes % 60), unit: "giờ")
    }
}
