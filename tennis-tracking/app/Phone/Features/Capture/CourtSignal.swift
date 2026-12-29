import Foundation

/// What is wrong while filming, for a player more than six metres away: the colour of the screen, a symbol, a few words.
struct CourtSignal: Equatable, Sendable {
    enum Tone: Sendable { case fine, waiting, doubt, alarm }

    struct Problem: Equatable, Sendable, Identifiable {
        let symbol: String
        /// Read from the court, on two lines.
        let words: [String]
        /// Read next to the phone.
        let text: String
        var title: String { words.joined(separator: " ") }
        var id: String { title }
    }

    let tone: Tone
    /// The most serious one first.
    let problems: [Problem]

    /// `watch`: `nil` when it is filmed without one. `isMissing`: the Watch had time to answer, and the alarm has sounded.
    init(pause: CameraPause?, watch: WatchVerdict?, hasRecorded: Bool, isMissing: Bool) {
        problems = [pause.map(Self.problem), watch.flatMap { Self.problem($0, hasRecorded: hasRecorded) }].compactMap { $0 }
        if pause != nil {
            tone = .alarm
        } else if case .notRecording = watch {
            tone = isMissing ? .alarm : .waiting
        } else {
            tone = watch == .lost ? .doubt : .fine
        }
    }

    private static func problem(_ pause: CameraPause) -> Problem {
        Problem(symbol: "video.slash.fill", words: ["Camera", "đang dừng"], text: "Lý do: \(pause.reason). \(pause.advice)")
    }

    private static func problem(_ watch: WatchVerdict, hasRecorded: Bool) -> Problem? {
        switch watch {
        case .notRecording(let text):
            return Problem(symbol: "applewatch.slash", words: ["Watch", hasRecorded ? "đã ngừng ghi" : "chưa ghi"], text: text)
        case .lost:
            return Problem(symbol: "applewatch.slash", words: ["Mất liên lạc", "với Watch"],
                           text: "Không biết Watch còn ghi không. Xem màn hình Watch, hoặc lại gần iPhone để kiểm tra.")
        case .recording, .separate: return nil
        }
    }
}
