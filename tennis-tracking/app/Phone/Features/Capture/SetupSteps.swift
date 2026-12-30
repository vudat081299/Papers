import SwiftUI
import TennisCore

@MainActor
struct PlaceStep: View {
    let state: SetupState
    @Binding var showsGuide: Bool
    let act: (CaptureAction) -> Void

    var body: some View {
        let forehand = CourtGuide.Corner.forehand(of: state.racketHand)
        CameraChoices(state: state, act: act)
        Text(state.place == .corner
            ? "Sau góc sân phía thuận tay, cách vạch cuối \(CourtGuide.distance(state.lens)) m, cao từ đầu người trở lên, chếch vào giữa sân."
            : "Dựng chân máy hoặc gậy nối cạnh cột lưới, cao 3 m nếu dựng được, ít nhất 2 m, quay về giữa vạch cuối phía bạn đứng.")
            .font(.subheadline)
        if state.place == .net { Notice(.info, title: "Hình không thấy bóng rơi đâu", text: Self.unseen) }
        if state.corner != forehand {
            Notice(.info, text: "Bạn cầm vợt tay \(state.racketHand.title): \(forehand.title(state.place).lowercased()) là phía thuận tay.")
        }
        Toggle("Khung sân mẫu", isOn: $showsGuide).tint(Palette.good).frame(minHeight: Touch.small)
        Button { act(.checkFraming) } label: {
            if state.isCheckingFraming { ProgressView() } else { Text("Kiểm tra người trong hình") }
        }
        .buttonStyle(.fieldGlass)
        .disabled(state.isCheckingFraming || !state.isCameraReady)
        if let framing = state.framing {
            Notice(framing.isGood ? .good : .warning, text: framing.message)
        } else {
            Text(FramingCheck.request(state.place)).font(.footnote).foregroundStyle(Palette.faint)
        }
        if state.place == .corner {
            MoreText(Self.advice, title: "Sân chật, chọn ống kính")
        } else {
            MoreText(Self.netAdvice, title: "Vì sao phải cao, vì sao cạnh cột")
        }
    }

    private static let unseen = "Vừa hỏng thì bấm Mark trên Watch, về nhà chấm lại các cú ấy. Muốn biết mình hỏng ở đâu thì đặt sau góc sân."

    private static let netAdvice = [
        "Hợp để xem động tác: máy nhìn thẳng vào bạn.",
        "Cột lưới chỉ cao khoảng 1 m. Kẹp thẳng lên cột thì máy nhìn quá thấp, chỗ đứng sau vạch lệch cỡ nửa mét trở lên. "
            + "Cao 2 m thì vùng đứng vẫn kém chắc, và app sẽ nhắc. Cao 3 m thì đỡ hơn nhiều.",
        "Đừng đặt chính giữa lưới: bóng dễ trúng máy.",
        "Đổi sân thì quay máy theo và đánh dấu lại vạch.",
    ]

    private static let advice = [
        "0,5× thấy hết sân từ \(CourtGuide.distance(.ultraWide)) m sau vạch cuối. Đổi lại, bóng ở vạch xa rất nhỏ, khó nhìn ra Vào hay Ngoài.",
        "1× thấy bóng to gần gấp đôi, nhưng phải lùi \(CourtGuide.distance(.wide)) m mới thấy đủ vạch cuối và chỗ đứng sau vạch.",
        "Nhiều sân chỉ có khoảng 5,5 m sau vạch cuối. Khi đó dùng 0,5× và kẹp máy lên hàng rào.",
        "Dùng chân máy hoặc kẹp gắn hàng rào, đừng tựa máy vào túi: máy xê dịch thì vạch sân lệch.",
    ]
}

@MainActor
struct LinesStep: View {
    let state: SetupState
    let act: (CaptureAction) -> Void

    var body: some View {
        if let lines = state.lines {
            StatusPill(severity: lines.agreement, text: "Vạch: \(lines.text)")
            Text((lines.isSnapped ? "" : "Đã kiểm \(lines.points) điểm. ") + "Vạch vàng phải trùng vạch thật.").font(.subheadline)
            if let concern = lines.concern { Notice(lines.standing?.level == .poor ? .warning : .info, title: concern.title, text: concern.text) }
            if let missing = lines.missing { Notice(.info, title: missing.title, text: missing.remedy(canWiden: state.hasLensChoice && state.lens == .wide)) }
        } else if let age = state.oldLines {
            Text("App còn vạch bạn đánh dấu \(age), cùng ống kính và chỗ đặt.").font(.subheadline)
            button("Xem vạch cũ trên hình", .lookAtOldLines)
            Text("Máy đã nhấc đi thì vạch cũ thường lệch. Khi ấy bạn kéo tiếp từ vạch cũ.").font(.footnote).foregroundStyle(Palette.faint)
        } else {
            Text("App cần vạch sân để tính chỗ đứng.").font(.subheadline)
            Notice(.info, title: "Máy gắn trên cao? Để sau", text: "Chạm nhiều lần dễ làm máy xê dịch. Ở nhà, bạn đánh dấu trên một hình của video, kết quả như nhau.")
        }
        button(state.lines != nil ? "Đánh dấu lại" : state.oldLines != nil ? "Đánh dấu mới" : "Đánh dấu ngay", .markLines)
        Toggle("Khoá nét", isOn: Binding(get: { state.isFocusLocked }, set: { act(.lockFocus($0)) }))
            .tint(Palette.good)
            .frame(minHeight: Touch.small)
            .disabled(!state.isCameraReady)
        Text(state.isFocusLocked ? "Mở khoá thì phải đánh dấu lại." : "Bấm Start thì app tự khoá nét.").font(.footnote).foregroundStyle(Palette.faint)
    }

    /// Both need a still picture first, which takes a moment.
    private func button(_ title: String, _ action: CaptureAction) -> some View {
        Button { act(action) } label: {
            if state.isTakingStill { ProgressView() } else { Text(title) }
        }
        .buttonStyle(.fieldGlass)
        .disabled(state.isTakingStill || !state.isLandscape || !state.isCameraReady)
    }
}

@MainActor
struct WatchStep: View {
    let state: SetupState
    let act: (CaptureAction) -> Void

    var body: some View {
        if state.withoutWatch { without } else { with }
        // With a Watch at hand it is a choice, otherwise it is how things are.
        if state.hasWatch, state.offersNoWatch {
            Toggle("Quay không cần Watch", isOn: Binding(get: { state.withoutWatch }, set: { act(.skipWatch($0)) }))
                .font(.headline)
                .tint(Palette.good)
                .frame(minHeight: Touch.small)
        }
    }

    @ViewBuilder private var without: some View {
        if !state.hasWatch { WatchLineLabel(line: state.watch) }
        Text("iPhone tìm đoạn có bóng bằng tiếng đập bóng, để bạn xem lại liền mạch.").font(.subheadline)
        Notice(.info, text: "Không có Watch thì không có từng cú, tốc độ vung và nhịp tim.")
        if state.leavesTrial { Notice(.warning, text: "Phiên thử cần Watch, nên buổi này không tính vào phiên thử.") }
    }

    @ViewBuilder private var with: some View {
        WatchLineLabel(line: state.watch)
        ForEach(state.watchAdvice, id: \.self) { Notice(.warning, text: $0) }
        Text("Bấm Start thì iPhone mở app trên Watch và bảo Watch ghi. Chờ viền màn hình thành xanh rồi hãy chơi.").font(.subheadline)
        Text("Khi viền đã xanh, vỗ tay ba cái").font(.headline)
        ClapRhythm()
    }
}

@MainActor
struct PeopleStep: View {
    let state: SetupState
    let act: (CaptureAction) -> Void

    var body: some View {
        Toggle("Mọi người trên sân đã biết và đồng ý bị quay, có cả tiếng", isOn: Binding(get: { state.hasConsent }, set: { act(.consent($0)) }))
            .font(.headline)
            .tint(Palette.good)
        if !state.trials.isEmpty { trial }
        Text("Bài tập").font(.headline)
        TextField("Ví dụ: thuận tay chéo sân", text: Binding(get: { state.drill }, set: { act(.drill($0)) }))
            .submitLabel(.done)
            .padding(.horizontal, Space.m)
            .frame(minHeight: Touch.small)
            .background(Palette.sunken, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        if !state.recentDrills.isEmpty { recent }
        Text("Cùng bài thì đặt cùng tên, để so được các buổi.").font(.footnote).foregroundStyle(Palette.faint)
    }

    private var recent: some View {
        ScrollView(.horizontal) {
            HStack(spacing: Space.s) {
                ForEach(state.recentDrills, id: \.self) { name in
                    let isOn = name == state.drill
                    Chip(isOn: isOn, action: { act(.drill(isOn ? "" : name)) }) { Text(name) }
                }
            }
        }
        .scrollIndicators(.hidden)
    }

    @ViewBuilder private var trial: some View {
        HStack {
            Text("Phiên thử").font(.headline)
            Spacer(minLength: Space.s)
            Picker("Phiên thử", selection: Binding(get: { state.trialID }, set: { act(.trial($0)) })) {
                Text("Không").tag(String?.none)
                ForEach(state.trials) { Text($0.name).tag(String?.some($0.id)) }
            }
            .labelsHidden()
        }
        .frame(minHeight: Touch.small)
        if let turn = state.turn { Text("\(turn.place): \(turn.cue.title), \(turn.cue.way)").font(.subheadline) }
    }
}

/// Where, on which side, through which lens.
@MainActor
private struct CameraChoices: View {
    let state: SetupState
    let act: (CaptureAction) -> Void

    var body: some View {
        VStack(spacing: Space.s) {
            FieldChoice(title: "Chỗ đặt máy", options: CameraPlace.allCases.map { .init(value: $0, title: $0.title) }, selection: state.place) { act(.stand($0)) }
            FieldChoice(title: state.place == .corner ? "Góc sân" : "Cột lưới",
                        options: CourtGuide.Corner.allCases.map { .init(value: $0, title: $0.title(state.place)) }, selection: state.corner) {
                act(.turnTo($0))
            }
            if state.hasLensChoice {
                FieldChoice(title: "Ống kính", options: CameraLens.allCases.map { .init(value: $0, title: $0.title, detail: gain($0)) }, selection: state.lens) {
                    act(.use($0))
                }
            }
        }
        .disabled(!state.isCameraReady)
    }

    private func gain(_ lens: CameraLens) -> String {
        lens == .ultraWide ? "thấy hết sân" : "rõ bóng, lùi \(CourtGuide.distance(lens)) m"
    }
}
