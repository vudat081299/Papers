import SwiftUI
import TennisCore

/// How the next session is filmed. Also opened from the camera screen, where `level` is what the microphone hears now.
@MainActor
struct CaptureOptionsView: View {
    @Bindable var settings: AppSettings
    var level: Double?

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                film
                if settings.capture.saves {
                    emptyCourt
                    sound
                    plays
                    if settings.capture.findsPlays { rests }
                }
                Button("Về mặc định") { settings.capture = CaptureOptions() }.buttonStyle(.secondary)
                Text("Đổi ở đây thì buổi quay sau mới theo.").font(.footnote).foregroundStyle(Palette.faint)
            }
            .padding(Space.l)
        }
        .screenBackground()
        .navigationTitle("Quay video")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var film: some View {
        CardFrame {
            OptionRow("Số hình mỗi giây", [(30, "30"), (60, "60")], $settings.capture.framesPerSecond,
                      note: "30 hình thì nhẹ máy và đỡ tốn chỗ hơn, nhưng xem chậm cú vung ít hình hơn.")
            OptionRow("Tự tắt màn hình khi không chạm", [(0, "Không"), (5, "5 giây"), (10, "10 giây"), (30, "30 giây")], $settings.capture.darkAfterS)
            OptionSwitch("Tiết kiệm pin và dung lượng", $settings.capture.saves,
                         note: "Hình thưa đi lúc sân trống và lúc nghỉ, tiếng vẫn đủ. Hình đã bỏ không lấy lại được. Chưa thử trên sân.")
            OptionSwitch("Hiện bảng nhận diện", $settings.capture.showsSenses)
        }
    }

    private var emptyCourt: some View {
        CardFrame("Sân trống") {
            OptionSwitch("Giảm số hình khi sân trống", $settings.capture.slowsEmptyCourt)
            if settings.capture.slowsEmptyCourt {
                OptionRow("Tìm người mỗi", [(1, "1 giây"), (5, "5 giây")], $settings.capture.lookEveryS)
                OptionRow("Sân trống khi không thấy ai liền", [(1, "1 lần"), (2, "2 lần"), (3, "3 lần")], $settings.capture.emptyLooks)
                OptionRow("Số hình mỗi giây khi sân trống", [(1, "1"), (5, "5")], $settings.capture.emptyFPS)
            }
        }
    }

    private var sound: some View {
        CardFrame("Tiếng bóng") {
            CardPart {
                Text("Độ to tối thiểu: \(Format.number(settings.capture.minLoudness)) dB")
                Slider(value: $settings.capture.minLoudness, in: SoundMeter.range, step: 1) { Text("Độ to tối thiểu") }.tint(Palette.accent)
                if let level { SoundMeter(level: level, least: settings.capture.minLoudness) }
            }
            OptionRow("To hơn tiếng nền", [(3, "3 lần"), (5, "5 lần"), (8, "8 lần"), (12, "12 lần")], $settings.capture.backgroundRatio)
            OptionSwitch("Chỉ nhận đúng tiếng bóng tennis", $settings.capture.onlyTennisSounds,
                         note: "Dùng bộ nhận tiếng có sẵn của iPhone. Nó phân biệt tiếng bóng với tiếng khác tốt tới đâu thì chưa đo.")
            if settings.capture.onlyTennisSounds {
                CardPart {
                    Text("Chắc chắn là tiếng tennis từ \(Format.percent(settings.capture.minTennisConfidence))")
                    Slider(value: $settings.capture.minTennisConfidence, in: 0...1, step: 0.05) { Text("Mức chắc chắn") }.tint(Palette.accent)
                }
                OptionRow("Tiếng đủ to nhưng chưa chắc là bóng", [(true, "Giữ đủ hình"), (false, "Coi như nghỉ")], $settings.capture.keepsUnsureSounds)
            }
        }
    }

    private var plays: some View {
        CardFrame("Pha bóng") {
            OptionSwitch("Nhận pha bóng", $settings.capture.findsPlays)
            if settings.capture.findsPlays {
                OptionSwitch("Bằng tiếng", $settings.capture.usesSound)
                OptionSwitch("Bằng hình", $settings.capture.usesPicture)
                OptionSwitch("Bằng Watch", $settings.capture.usesWatch)
                if !settings.capture.looksForPlays {
                    CardPart { Notice(.warning, text: "Không còn cách nào để nhận pha bóng, nên app giữ đủ hình.") }
                }
                OptionRow("Hết pha sau khi im bóng", [(3, "3 giây"), (5, "5 giây"), (8, "8 giây")], $settings.capture.playEndS)
                OptionRow("Số dấu để tính là pha bóng", [(1, "1"), (2, "2")], $settings.capture.minSigns,
                          note: "Một dấu là một tiếng bóng, một đường bóng bay, hoặc một cú vung của Watch. Đặt 2 thì mất hình cú giao hỏng.")
            }
        }
    }

    private var rests: some View {
        CardFrame("Lúc nghỉ") {
            OptionSwitch("Giảm hình lúc nghỉ", $settings.capture.thinsRests,
                         note: "Tắt thì app vẫn nhận pha bóng và hiện ra, nhưng giữ đủ hình. Dùng để thử trước.")
            if settings.capture.thinsRests {
                OptionRow("Số hình mỗi giây lúc nghỉ", [(1, "1"), (2, "2"), (5, "5")], $settings.capture.restFPS,
                          note: "Chọn 5 thì cả video nặng hơn, vì cần nhiều hình xem riêng được.")
                OptionRow("Giữ thêm trước và sau pha bóng", [(3, "3 giây"), (5, "5 giây"), (8, "8 giây"), (10, "10 giây")], $settings.capture.marginS)
                OptionRow("Chờ Watch sau mỗi phút", [(15, "15 giây"), (30, "30 giây"), (60, "60 giây")], $settings.capture.watchWaitS)
            }
        }
    }
}

/// The same page over the camera.
@MainActor
struct CaptureOptionsSheet: View {
    let settings: AppSettings
    var level: Double?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            CaptureOptionsView(settings: settings, level: level)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
        }
    }
}

@MainActor
private struct OptionRow<Value: Hashable>: View {
    let title: String
    let options: [(Value, String)]
    @Binding var selection: Value
    let note: String?

    init(_ title: String, _ options: [(Value, String)], _ selection: Binding<Value>, note: String? = nil) {
        self.title = title
        self.options = options
        self.note = note
        _selection = selection
    }

    var body: some View {
        CardPart(spacing: Space.s) {
            Text(title)
            Choice(title, options, selection: $selection)
            if let note { Text(note).font(.footnote).foregroundStyle(Palette.faint) }
        }
    }
}

@MainActor
private struct OptionSwitch: View {
    let title: String
    @Binding var isOn: Bool
    let note: String?

    init(_ title: String, _ isOn: Binding<Bool>, note: String? = nil) {
        self.title = title
        self.note = note
        _isOn = isOn
    }

    var body: some View {
        CardPart(spacing: Space.xs) {
            Toggle(title, isOn: $isOn).tint(Palette.good)
            if let note { Text(note).font(.footnote).foregroundStyle(Palette.faint) }
        }
    }
}
