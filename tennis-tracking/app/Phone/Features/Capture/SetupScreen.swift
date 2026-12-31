import SwiftUI

/// Before Start: the way out and a remark over the picture, the panel beside or below it.
@MainActor
struct SetupScreen: View {
    let state: SetupState
    let place: PicturePlace
    @Binding var showsGuide: Bool
    let step: SetupStep?
    let act: (CaptureAction) -> Void
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        // One layout that changes its axis keeps the open step while the phone turns.
        let layout = height == .compact ? AnyLayout(HStackLayout(spacing: 0)) : AnyLayout(VStackLayout(spacing: 0))
        layout {
            overPicture
                .padding(.top, height == .compact ? max(0, place.beside().minY - place.safe.minY) : 0)
                .padding(.bottom, height == .compact ? max(0, place.safe.maxY - place.beside().maxY) : 0)
                .frame(maxWidth: .infinity, maxHeight: height == .compact ? .infinity : place.above().height, alignment: .topLeading)
            VStack(alignment: .leading, spacing: Space.s) {
                SetupPanel(state: state, showsGuide: $showsGuide, open: step, act: act)
            }
            .frame(width: height == .compact ? place.panelWidth : nil)
            .frame(maxWidth: height == .compact ? nil : .infinity, maxHeight: .infinity)
            // A phone on its side is too low for the largest text next to a picture. The panel scrolls and keeps it.
            .dynamicTypeSize(...(height == .compact ? DynamicTypeSize.accessibility1 : .accessibility5))
            .padding(height == .compact ? .vertical : .all, Space.l)
        }
        // Next to a notch the display already leaves this room.
        .padding(.trailing, height == .compact && place.safe.maxX == place.display.width ? PicturePlace.gap : 0)
    }

    private var overPicture: some View {
        VStack(alignment: .leading) {
            Button { act(.close) } label: {
                Image(systemName: "xmark").font(.headline).foregroundStyle(.white)
                    .frame(width: Touch.small, height: Touch.small)
                    .background(Palette.scrimPanel, in: Circle())
                    .contentShape(Circle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Đóng")
            if let senses = state.senses { PanelScroll { SensePanel(state: senses, act: act) } } else { Spacer(minLength: 0) }
            if let note = state.pictureNote(hasGuide: showsGuide) { FieldPill(note) }
        }
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .padding(.vertical, Space.m)
        .padding(.horizontal, height == .compact ? Space.m + max(0, PicturePlace.edge - place.safe.minX) : PicturePlace.edge + Space.m)
    }
}
