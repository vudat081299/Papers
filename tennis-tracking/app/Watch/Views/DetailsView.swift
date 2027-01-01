import SwiftUI
import TennisCore

/// Behind the line under Start: every caution in full and the state of the Watch.
struct DetailsView: View {
    @Environment(WatchModel.self) private var model

    var body: some View {
        List {
            ForEach(model.readyCautions) { caution in
                CautionView(caution: caution).bareRow()
            }
            Group { facts }.cardRow()
        }
        .navigationTitle("Chi tiết")
    }

    @ViewBuilder private var facts: some View {
        DetailRow(title: "Pin", value: battery)
        DetailRow(title: "iPhone", value: model.isPhoneReachable ? "Đã nối" : "Chưa nối, vẫn ghi được")
        DetailRow(title: "Bộ nhớ trống", value: model.device.freeBytes.map(Format.bytes) ?? "Chưa rõ")
    }

    private var battery: String {
        guard let battery = model.device.battery else { return "Chưa rõ" }
        return Format.percent(battery) + (model.device.isCharging ? ", đang sạc" : "")
    }
}

/// The name bold, its value grey below it, as in the rows on the iPhone.
struct DetailRow: View {
    let title: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).font(.headline).foregroundStyle(Palette.ink)
            Text(value).font(.footnote).foregroundStyle(Palette.faint)
        }
        .accessibilityElement(children: .combine)
    }
}
