import SwiftUI
import TennisCore

/// First run: what the app does, how to set up, whose consent is needed, which hand wears the Watch.
@MainActor
struct IntroView: View {
    @Bindable var settings: AppSettings
    @State private var page = 0
    @State private var agreed = false
    private let last = 3

    var body: some View {
        VStack(spacing: 0) {
            TabView(selection: $page) {
                step("figure.tennis", "Xem lại từng cú đánh",
                     ["Đặt iPhone sau góc sân, đeo Apple Watch ở tay cầm vợt.", "Bấm Start, chơi, bấm Stop.",
                      "App tự tìm từng cú, đoán loại cú và chỗ bạn đứng. Bạn bấm vào là xem đúng đoạn.",
                      "Vừa hỏng một cú muốn xem lại thì bấm Mark trên Watch."]).tag(0)
                step("iphone.gen3.landscape", "Đặt máy và vỗ tay",
                     ["Đặt máy cách vạch cuối khoảng 6 m, cao từ đầu người trở lên, chếch vào giữa sân.",
                      "Chạm vào các giao điểm vạch để app đo được khoảng cách.",
                      "Đầu và cuối buổi, đứng trước máy vỗ ba cái: hai cái liền, đợi khoảng một giây, rồi cái thứ ba. App dùng tiếng vỗ để khớp giờ hai máy."]).tag(1)
                consent.tag(2)
                hands.tag(3)
            }
            .tabViewStyle(.page(indexDisplayMode: .always))
            .indexViewStyle(.page(backgroundDisplayMode: .always))
            Button(page == last ? "Bắt đầu dùng" : "Tiếp") {
                if page == last { settings.introSeen = true } else { withAnimation { page += 1 } }
            }
            .buttonStyle(.primary)
            .disabled(page >= 2 && !agreed)
            .padding(20)
        }
        .background(Color(.systemBackground))
        .interactiveDismissDisabled()
    }

    private func step(_ symbol: String, _ title: String, _ lines: [String]) -> some View {
        pageBody(symbol, title) {
            ForEach(lines, id: \.self) { line in
                Label { Text(line) } icon: { Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.accentColor) }
            }
        }
    }

    private var consent: some View {
        pageBody("person.2.badge.key", "Hỏi trước khi quay người khác") {
            Text("Video có thể có người đánh cùng và người ở sân bên. Hãy nói cho họ biết bạn quay để làm gì, và chỉ quay khi họ đồng ý.")
            Text("Mọi thứ nằm trên iPhone và Watch của bạn. App không tải gì lên mạng. Bản sao lưu iPhone, nếu bạn bật, có nhãn và dữ liệu cổ tay nhưng không có video. Bạn xoá được từng buổi bất cứ lúc nào.")
            Toggle("Tôi sẽ hỏi và chỉ quay khi mọi người đồng ý", isOn: $agreed).frame(minHeight: Theme.minTouch)
        }
    }

    private var hands: some View {
        pageBody("applewatch", "Bạn cầm vợt tay nào?") {
            HandPickers(racket: $settings.racketHand, watch: $settings.watchWrist)
            Text("Đeo Watch ở tay cầm vợt là tốt nhất. Đeo tay kia app vẫn tìm ra phần lớn cú, nhưng không có tốc độ vung và không phân biệt được vô-lê. Một buổi chỉ một người đeo; đổi người thì mở buổi mới.")
                .foregroundStyle(.secondary)
        }
    }

    private func pageBody<Content: View>(_ symbol: String, _ title: String, @ViewBuilder content: () -> Content) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Image(systemName: symbol).font(.system(size: 60)).foregroundStyle(Color.accentColor).accessibilityHidden(true)
                Text(title).font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                content()
            }
            .frame(maxWidth: 560, alignment: .leading)
            .padding(28)
            .padding(.bottom, 40)
            .frame(maxWidth: .infinity)
        }
    }
}

@MainActor
struct HandPickers: View {
    @Binding var racket: Hand
    @Binding var watch: Hand

    var body: some View {
        Picker("Tay cầm vợt", selection: $racket) {
            Text("Tay phải").tag(Hand.right)
            Text("Tay trái").tag(Hand.left)
        }
        Picker("Tay đeo Watch", selection: $watch) {
            Text("Tay phải").tag(Hand.right)
            Text("Tay trái").tag(Hand.left)
        }
        if racket != watch {
            Notice(level: .info, text: "Watch ở tay không cầm vợt: app vẫn đoán loại cú nhưng kém đúng hơn, và không đo được tốc độ vung.")
        }
    }
}
