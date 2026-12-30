import SwiftUI
import TennisCore

/// Do the old lines still fit? Never decided for the player.
@MainActor
struct OldLinesView: View {
    let image: CGImage
    let old: OldLines
    let onKeep: () -> Void
    let onCorrect: () -> Void
    let onNew: () -> Void
    let onCancel: () -> Void

    var body: some View {
        FieldLayout {
            Image(decorative: image, scale: 1).resizable()
                .overlay { CourtLines(lines: CourtLines.projected(old.record)) }
                .aspectRatio(CGFloat(image.width) / CGFloat(image.height), contentMode: .fit)
                .clipShape(RoundedRectangle(cornerRadius: Radius.court, style: .continuous))
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Ảnh sân bây giờ, có vạch vàng của lần đánh dấu trước")
        } panel: {
            PanelScroll {
                Text("Vạch cũ còn khớp không?").font(.title2.bold()).accessibilityAddTraits(.isHeader)
                Text("Đánh dấu \(old.age)").font(.subheadline).foregroundStyle(Palette.faint)
                Notice(old.remark.severity, text: old.remark.text)
            }
            switch old.offer {
            case .keepFirst:
                Button("Vẫn khớp", action: onKeep).buttonStyle(.field)
                Button("Chỉnh lại", action: onCorrect).buttonStyle(.fieldGlass)
            case .correctFirst:
                Button("Chỉnh lại", action: onCorrect).buttonStyle(.field)
                Button("Vẫn khớp", action: onKeep).buttonStyle(.fieldGlass)
            case .correctOnly:
                Button("Chỉnh lại", action: onCorrect).buttonStyle(.field)
            }
            Button("Đánh dấu mới", action: onNew).buttonStyle(.fieldGlass)
            Button("Huỷ", action: onCancel).buttonStyle(.text(Palette.ink))
        }
        .fieldScreen()
        .preferredColorScheme(.dark)
    }
}
