import SwiftUI
import TennisCore

/// Goes through strokes without a result: one tap each, and the next clip starts by itself.
@MainActor
struct OutcomeWalkView: View {
    typealias Purpose = OutcomeWalk.Purpose

    @State private var walk: OutcomeWalk
    @State private var clip = ClipPlayer()
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, purpose: Purpose) {
        self.init(walk: OutcomeWalk(review: model, purpose: purpose))
    }

    init(walk: OutcomeWalk) { _walk = State(initialValue: walk) }

    private var model: ReviewModel { walk.review }

    var body: some View {
        NavigationStack {
            Group {
                if let item = walk.item {
                    page(item)
                } else if walk.ids != nil {
                    finished
                } else if model.loadFailed {
                    ContentUnavailableView("Không đọc được buổi này", systemImage: "exclamationmark.triangle")
                } else {
                    ProgressView("Đang mở…").frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle(walk.purpose.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
        }
        .task { await walk.open() }
        .onChange(of: walk.item?.id) { clip.show(walk.item.flatMap(model.clip)) }
        .task(id: model.rows) { await walk.count() }
        .plays(model.videoURL, on: clip)
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    private func page(_ item: StrokeItem) -> some View {
        ScrollView {
            VStack(spacing: 16) {
                if clip.isOpen, model.clip(of: item) != nil {
                    ClipPlayerView(clip: clip)
                } else {
                    ContentUnavailableView("Không có hình cho cú này", systemImage: "video.slash").frame(height: 200)
                }
                VStack(spacing: 16) {
                    HStack(spacing: 12) {
                        KindBadge(kind: item.kind)
                        VStack(alignment: .leading) {
                            Text(item.kind.title).font(.headline)
                            Text("phút \(Format.clock(item.minute * 60))").font(.subheadline).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Text("Còn \(walk.left) cú").font(.title3.weight(.semibold).monospacedDigit())
                    }
                    .accessibilityElement(children: .combine)
                    OutcomeButtons(selected: item.outcome) { outcome in
                        UISelectionFeedbackGenerator().selectionChanged()
                        walk.record(outcome)
                    }
                    HStack {
                        Button("Cú trước", systemImage: "chevron.left") { walk.back() }.disabled(walk.index == 0)
                        Spacer()
                        Menu("Sai loại cú") {
                            ForEach(StrokeKind.playable.filter { $0 != item.kind }, id: \.self) { kind in
                                Button(kind.title, systemImage: kind.symbol) { Task { await walk.change(to: kind) } }
                            }
                            Button("Không phải cú đánh", systemImage: "nosign", role: .destructive) { Task { await walk.change(to: nil) } }
                        }
                        Spacer()
                        Button("Bỏ qua") { walk.next() }
                    }
                    .frame(minHeight: Theme.minTouch)
                    Text(walk.note).font(.footnote).foregroundStyle(.secondary).frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.horizontal, 16)
            }
            .padding(.bottom, 24)
        }
    }

    private var finished: some View {
        ContentUnavailableView {
            Label(walk.ids?.isEmpty == true ? "Không còn cú nào cần ghi" : "Đã đi hết", systemImage: "checkmark.circle")
        } description: {
            Text(walk.note)
        } actions: {
            if walk.others > 0 {
                Button("Ghi tiếp \(walk.others) cú khác") { walk.start(.others) }.buttonStyle(.borderedProminent)
            }
            Button("Đóng") { dismiss() }
        }
    }
}
