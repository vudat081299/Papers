import SwiftUI
import TennisCore

/// Where the player stood, and how often the strokes from each place were missed.
@MainActor
struct StandingPart: View {
    let kind: StrokeKind
    /// `nil` with too few strokes to count.
    let squares: StandingSquares?
    /// `nil` while not nearly all strokes of the kind have a result.
    let misses: ZoneMisses?
    /// The phone stood too low to tell the places apart well.
    var doubt: String?
    var isReadOnly = false

    var body: some View {
        PagePart("\(kind.title): đứng đâu thì hỏng", remark: remark) {
            if let doubt { Notice(.warning, text: doubt) }
            if let misses { MissRows(rates: misses.places) }
            if let squares {
                LargeTextStack(alignment: .top, spacing: Space.l, stacked: Space.m) {
                    Text("Ô càng đậm càng nhiều cú, mỗi ô 1 m. Vạch đậm là vạch cuối.")
                        .smallPrint()
                        .frame(maxWidth: .infinity, alignment: .leading)
                    SquaresChart(squares: squares.counts.map { .init(ahead: $0.key.x, across: $0.key.y, count: $0.value) }).frame(width: 168)
                }
            }
        }
    }

    private var remark: String {
        if misses == nil, isReadOnly { return CopyWords.unscored(kind) }
        if misses == nil { return "Chấm từ \(Format.percent(TennisConfig.adviceScored)) số cú \(kind.title.lowercased()) có hình thì app mới nói chỗ nào hỏng bao nhiêu." }
        return "Phần cú hỏng ở mỗi chỗ. Một buổi thôi, chưa nói lên thói quen; dưới \(TennisConfig.adviceMinStrokes) cú thì chỉ đếm."
    }
}
