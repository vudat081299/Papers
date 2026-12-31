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
            ? "Sau góc sân phía thuận tay, cách vạch cuối \(CourtGuide.distance(state.lens)) m, cao hơn đầu người."
            : "Cạnh cột lưới, cao 2–3 m, quay về phía bạn đứng.")
            .font(.subheadline)
        if state.place == .net { Notice(.info, title: "Hình không thấy bóng rơi đâu", text: Self.unseen) }
        if state.corner != forehand {
            Notice(.info, text: "Bạn cầm vợt tay \(state.racketHand.title): \(forehand.title(state.place).lowercased()) là phía thuận tay.")
        }
        Toggle("Khung sân mẫu", isOn: $showsGuide).switchLook()
        Button { act(.checkFraming) } label: { BusyLabel("Kiểm tra người trong hình", isBusy: state.isCheckingFraming) }.buttonStyle(.fieldGlass)
        .disabled(state.isCheckingFraming || !state.isCameraReady)
        if let framing = state.framing {
            Notice(framing.isGood ? .good : .warning, text: framing.message)
        } else {
            Text(FramingCheck.request(state.place)).smallPrint()
        }
        Text("Tập một mình thì bỏ qua bước này: khung sân mẫu trùng vạch thật là đủ.").smallPrint()
        if state.place == .corner {
            MoreText(Self.advice, title: "Sân chật, chọn ống kính")
        } else {
            MoreText(Self.netAdvice, title: "Vì sao phải cao, vì sao cạnh cột")
        }
    }

    private static let unseen = "Cú hỏng thì bấm Mark trên Watch để chấm sau."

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
            Text("Vạch cũ lệch thì kéo tiếp từ đó.").smallPrint()
        } else {
            Text(state.withoutWatch ? "Quay không có Watch thì không bắt buộc đánh dấu vạch sân." : "App cần vạch sân để tính chỗ đứng.").font(.subheadline)
            Notice(.info, title: "Máy gắn trên cao?", text: "Về nhà đánh dấu trên video cũng được.")
        }
        button(state.lines != nil ? "Đánh dấu lại" : state.oldLines != nil ? "Đánh dấu mới" : "Đánh dấu ngay", .markLines)
        Toggle("Khoá nét", isOn: Binding(get: { state.isFocusLocked }, set: { act(.lockFocus($0)) }))
            .switchLook()
            .disabled(!state.isCameraReady)
        Text(state.isFocusLocked ? "Mở khoá thì phải đánh dấu lại." : "Bấm Start thì app tự khoá nét.").smallPrint()
    }

    /// Both need a still picture first, which takes a moment.
    private func button(_ title: String, _ action: CaptureAction) -> some View {
        Button { act(action) } label: { BusyLabel(title, isBusy: state.isTakingStill) }.buttonStyle(.fieldGlass)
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
                .switchLook()
        }
    }

    @ViewBuilder private var without: some View {
        if !state.hasWatch { WatchLineLabel(line: state.watch) }
        Text("iPhone tự tìm đoạn có bóng để bạn xem lại.").font(.subheadline)
        Notice(.info, text: "Không có Watch thì không có từng cú, tốc độ vung và nhịp tim.")
        if state.leavesTrial { Notice(.warning, text: "Phiên thử cần Watch, nên buổi này không tính vào phiên thử.") }
    }

    @ViewBuilder private var with: some View {
        WatchLineLabel(line: state.watch)
        ForEach(state.watchAdvice, id: \.self) { Notice(.warning, text: $0) }
        Text("Bấm Start thì Watch ghi theo. Chờ viền xanh rồi hãy chơi.").font(.subheadline)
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
            .switchLook()
        if !state.trials.isEmpty { trial }
        Text("Bài tập").font(.headline)
        TextField("Ví dụ: thuận tay chéo sân", text: Binding(get: { state.drill }, set: { act(.drill($0)) }))
            .submitLabel(.done)
            .inputField()
        if !state.recentDrills.isEmpty { recent }
        Text("Cùng bài thì đặt cùng tên, để so được các buổi.").smallPrint()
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
            SegmentBar(title: "Chỗ đặt máy", options: CameraPlace.allCases.map { .init(id: $0, name: $0.title) }, selection: state.place, look: .field) { act(.stand($0)) }
            SegmentBar(title: state.place == .corner ? "Góc sân" : "Cột lưới",
                       options: CourtGuide.Corner.allCases.map { .init(id: $0, name: $0.title(state.place)) }, selection: state.corner, look: .field) {
                act(.turnTo($0))
            }
            if state.hasLensChoice {
                SegmentBar(title: "Ống kính", options: CameraLens.allCases.map { .init(id: $0, name: $0.title, detail: gain($0)) }, selection: state.lens, look: .field) {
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
