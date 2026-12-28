import SwiftUI
import TennisCore

/// The trial block being played: its words, and its button. The iPhone stands too far away to press its buttons between blocks.
/// Two views without a stack around them, so that this button gets as much of the screen as Mark does.
struct BlockPanel: View {
    let block: BlockCue
    @Environment(WatchModel.self) private var model

    var body: some View {
        Group {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline) {
                    Text(block.title).font(.headline).foregroundStyle(Palette.ink)
                    Spacer(minLength: Space.xs)
                    Text("Lượt \(block.number)/\(block.total)").font(.footnote).foregroundStyle(Palette.faint)
                }
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                detail
                    .font(.footnote)
                    .lineLimit(2)
            }
            // The buttons take what is left, not what the words need.
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Space.xs)
            // The page cannot scroll without moving Mark.
            .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
            Button(action: model.pressBlock) { Text(action).font(.title3.bold()) }
                .buttonStyle(BigButtonStyle())
                .disabled(isEnding)
        }
    }

    private var isEnding: Bool { model.press?.end != nil }

    private var action: String {
        if isEnding { return "Đang báo iPhone…" }
        return block.isRunning ? "Xong lượt" : "Bắt đầu lượt"
    }

    private var detail: Text {
        if model.press != nil, !isEnding {
            return Text("Chưa báo được iPhone, đang thử lại.").foregroundStyle(Palette.warning)
        }
        return Text("\(block.strokes) cú · \(block.way)").foregroundStyle(Palette.ink)
    }
}
