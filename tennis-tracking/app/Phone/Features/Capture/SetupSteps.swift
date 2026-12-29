import SwiftUI

@MainActor
struct PlaceStep: View {
    let state: SetupState
    @Binding var showsGuide: Bool
    let act: (CaptureAction) -> Void

    var body: some View {
        let forehand = CourtGuide.Corner.forehand(of: state.racketHand)
        CameraChoices(state: state, act: act)
        Text("Sau góc sân phía thuận tay, cách vạch cuối \(CourtGuide.distance(state.lens)) m, cao từ đầu người trở lên, chếch vào giữa sân.")
            .font(.subheadline)
        if state.corner != forehand {
            Notice(.info, text: "Bạn cầm vợt tay \(state.racketHand.title): \(forehand.title.lowercased()) là phía thuận tay.")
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
            Text(FramingCheck.request).font(.footnote).foregroundStyle(Palette.faint)
        }
        MoreText(Self.advice, title: "Sân chật, chọn ống kính")
    }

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
            StatusPill(severity: lines.readiness, text: lines.text)
            Text("Đã chạm \(lines.points) điểm. Vạch vàng phải trùng vạch thật.").font(.subheadline)
        } else {
            Text("App cần vạch sân để tính chỗ đứng.").font(.subheadline)
            Notice(.info, title: "Máy gắn trên cao? Để sau", text: "Chạm nhiều lần dễ làm máy xê dịch. Ở nhà, bạn chạm trên một hình của video, kết quả như nhau.")
        }
        Button(state.lines == nil ? "Đánh dấu ngay" : "Đánh dấu lại") { act(.markLines) }
            .buttonStyle(.fieldGlass)
            .disabled(!state.isLandscape || !state.isCameraReady)
        Toggle("Khoá nét", isOn: Binding(get: { state.isFocusLocked }, set: { act(.lockFocus($0)) }))
            .tint(Palette.good)
            .frame(minHeight: Touch.small)
            .disabled(!state.isCameraReady)
        Text(state.isFocusLocked ? "Mở khoá thì phải đánh dấu lại." : "Bấm Start thì app tự khoá nét.").font(.footnote).foregroundStyle(Palette.faint)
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

/// Which corner, which lens.
@MainActor
private struct CameraChoices: View {
    let state: SetupState
    let act: (CaptureAction) -> Void

    var body: some View {
        VStack(spacing: Space.s) {
            FieldChoice(title: "Góc đặt máy", options: CourtGuide.Corner.allCases.map { .init(value: $0, title: $0.title) }, selection: state.corner) {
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
