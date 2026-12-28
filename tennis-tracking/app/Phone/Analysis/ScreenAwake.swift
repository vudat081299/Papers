import UIKit

/// Several features can ask to keep the screen on; it dims again when none do.
@MainActor
enum ScreenAwake {
    private static var reasons: Set<String> = []

    static func set(_ reason: String, _ active: Bool) {
        if active { reasons.insert(reason) } else { reasons.remove(reason) }
        UIApplication.shared.isIdleTimerDisabled = !reasons.isEmpty
    }
}
