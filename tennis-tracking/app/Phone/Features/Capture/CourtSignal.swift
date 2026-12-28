import Foundation

/// What the screen says to a player more than six metres away: the colour of all of it, a symbol, a few words.
struct CourtSignal: Equatable, Sendable {
    enum Tone: Sendable { case fine, waiting, doubt, alarm }

    struct Problem: Equatable, Sendable, Identifiable {
        let symbol: String
        /// Read from the court.
        let words: String
        /// Read next to the phone.
        let text: String
        var canRetry = false
        var id: String { words }
    }

    let tone: Tone
    /// The most serious one first.
    var problems: [Problem] = []

    /// `isMissing`: the Watch had time to answer, and the alarm has sounded.
    init(pause: CameraPause?, watch: WatchVerdict, hasRecorded: Bool, isMissing: Bool) {
        var problems: [Problem] = []
        if let pause {
            problems.append(Problem(symbol: "video.slash.fill", words: "CAMERA ĐANG DỪNG", text: "Lý do: \(pause.reason). \(pause.advice)"))
        }
        switch watch {
        case .notRecording(let text):
            problems.append(Problem(symbol: "applewatch.slash", words: hasRecorded ? "WATCH ĐÃ NGỪNG GHI" : "WATCH CHƯA GHI",
                                    text: text + " Không có Watch thì buổi này không có số liệu cú đánh.", canRetry: true))
        case .lost:
            problems.append(Problem(symbol: "applewatch.slash", words: "MẤT LIÊN LẠC VỚI WATCH",
                                    text: "Không biết Watch còn ghi không. Xem màn hình Watch, hoặc lại gần iPhone để kiểm tra."))
        case .recording, .separate: break
        }
        self.problems = problems

        if pause != nil {
            tone = .alarm
        } else if case .notRecording = watch {
            tone = isMissing ? .alarm : .waiting
        } else {
            tone = watch == .lost ? .doubt : .fine
        }
    }

    /// Fills the whole screen instead of only its edge.
    var isLoud: Bool { tone == .alarm || tone == .doubt }
}
