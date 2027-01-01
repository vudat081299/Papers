import SwiftUI
import TennisCore

/// Anywhere beside the court will do: the lines tell the app the rest.
@MainActor
struct PlaceStep: View {
    let state: SetupState
    let act: (CaptureAction) -> Void

    var body: some View {
        PhoneOnCourt(stand: state.stand) { act(.stand($0)) }.disabled(!state.isCameraReady)
        TwoLines(state.stand.words, "Kéo iPhone tới đúng chỗ bạn đặt. Áng chừng là được.", isSmall: true)
        if let remark = state.stand.remark(canWiden: state.hasLensChoice) { Notice(remark.severity, title: remark.title, text: remark.text) }
        if state.hasLensChoice {
            SegmentBar(title: "Ống kính", options: CameraLens.allCases.map { .init(id: $0, name: $0.title) }, selection: state.stand.lens, look: .field) { act(.use($0)) }
                .disabled(!state.isCameraReady)
        }
        Button { act(.checkFraming) } label: { BusyLabel("Kiểm tra người trong hình", isBusy: state.isCheckingFraming) }.buttonStyle(.fieldGlass)
        .disabled(state.isCheckingFraming || !state.isCameraReady)
        if let framing = state.framing {
            Notice(framing.isGood ? .good : .warning, text: framing.message)
        } else {
            Text(FramingCheck.request + " Tập một mình thì bỏ qua.").smallPrint()
        }
        MoreText(Self.advice, title: "Đặt ở đâu thì tốt nhất")
    }

    private static let advice = [
        "Muốn biết cú hỏng ở đâu: đặt sau góc sân phía tay cầm vợt, cao hơn đầu người. Hình thấy cả chỗ bóng rơi.",
        "Muốn xem động tác: đặt cạnh cột lưới, quay về phía bạn, cao 2–3 m. Cột chỉ cao khoảng 1 m, kẹp thẳng lên cột thì chỗ đứng lệch nửa mét trở lên.",
        "0,5× thấy hết sân từ \(CourtGuide.distance(.ultraWide)) m sau vạch cuối, nhưng bóng ở vạch xa rất nhỏ. 1× thấy bóng to gần gấp đôi, và phải lùi \(CourtGuide.distance(.wide)) m.",
        "Sân chật, chỉ có khoảng 5,5 m sau vạch cuối: dùng 0,5× và kẹp máy lên hàng rào.",
        "Dùng chân máy hoặc kẹp gắn hàng rào, đừng tựa máy vào túi: máy xê dịch thì vạch sân lệch. Đừng đặt chính giữa lưới, bóng dễ trúng máy.",
        "Đổi sân thì quay máy theo và đánh dấu lại vạch.",
    ]
}

@MainActor
struct LinesStep: View {
    let state: SetupState
    let act: (CaptureAction) -> Void

    var body: some View {
        if let lines = state.lines {
            StatusPill(severity: lines.agreement, text: "Vạch: \(lines.text)")
            Text("Vạch vàng phải trùng nửa sân của bạn.").font(.subheadline)
            if let concern = lines.concern { Notice(lines.standing?.level == .poor ? .warning : .info, title: concern.title, text: concern.text) }
            if let missing = lines.missing { Notice(.info, title: missing.title, text: missing.remedy(canWiden: state.hasLensChoice && state.stand.lens == .wide)) }
        } else if let age = state.oldLines {
            Text("App còn vạch bạn đánh dấu \(age), cùng ống kính.").font(.subheadline)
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
        Text("Bấm Start thì iPhone gọi Watch ghi theo, kể cả khi màn Watch đã tắt. Chờ viền xanh rồi hãy chơi.").font(.subheadline)
        Text("Khi viền đã xanh, vỗ tay ba cái").font(.headline)
        ClapRhythm()
    }
}

@MainActor
struct DrillStep: View {
    let state: SetupState
    let act: (CaptureAction) -> Void

    var body: some View {
        if !state.trials.isEmpty { trial }
        Text("Tên bài").font(.headline)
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
