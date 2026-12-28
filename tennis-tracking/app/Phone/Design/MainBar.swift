import SwiftUI

enum MainPage: CaseIterable, Hashable {
    case sessions, answers, practice

    var title: String {
        switch self {
        case .sessions: return "Buổi chơi"
        case .answers: return "Trả lời"
        case .practice: return "Tập"
        }
    }

    var symbol: String {
        switch self {
        case .sessions: return "circle.dotted"
        case .answers: return "text.bubble"
        case .practice: return "arrow.left.arrow.right"
        }
    }
}

/// The floating bar of the three main pages, with the button that films next to it.
@MainActor
struct MainBar: View {
    @Binding var page: MainPage
    /// `nil` on a page whose main button already films.
    var onFilm: (() -> Void)?

    var body: some View {
        HStack(spacing: 10) {
            HStack(spacing: 0) {
                ForEach(MainPage.allCases, id: \.self) { item in tab(item) }
            }
            .padding(5)
            .frame(maxWidth: .infinity, minHeight: Touch.bar)
            .background(Palette.bar, in: Capsule())
            if let onFilm { film(onFilm) }
        }
        // The labels are read out in full; larger ones would not fit three times.
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .padding(.horizontal, Space.l)
        .padding(.top, Space.xl)
        .padding(.bottom, Space.xs)
        .background {
            LinearGradient(colors: [Palette.background.opacity(0), Palette.background, Palette.background], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea(edges: .bottom)
                .allowsHitTesting(false)
        }
    }

    private func tab(_ item: MainPage) -> some View {
        let isOn = item == page
        return Button { page = item } label: {
            VStack(spacing: 3) {
                Image(systemName: item.symbol).font(.system(size: 19, weight: .semibold)).frame(height: 23)
                Text(item.title).font(.caption.weight(.semibold))
            }
            .foregroundStyle(isOn ? Palette.onNight : Palette.onNightFaint)
            .frame(maxWidth: .infinity, minHeight: Touch.bar - 10)
            .background(isOn ? Palette.nightGlass : .clear, in: Capsule())
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    private func film(_ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 5) {
                Circle().fill(Palette.recording).frame(width: 21, height: 21)
                    .padding(2.5).overlay { Circle().strokeBorder(.white, lineWidth: 2) }.frame(height: 25)
                Text("Quay").font(.caption.weight(.semibold))
            }
            .foregroundStyle(Palette.onNight)
            .frame(width: 76, height: Touch.bar)
            .background(Palette.bar, in: Capsule())
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Quay buổi mới")
    }
}

/// Which main page is open and what the bar does; the pages put the bar at their bottom themselves, so that a page behind them covers it.
@MainActor
struct MainNavigation {
    var page: Binding<MainPage>
    /// With the id of a trial, its next block comes along.
    var film: (String?) -> Void
}

private struct MainNavigationKey: @preconcurrency EnvironmentKey {
    @MainActor static let defaultValue = MainNavigation(page: .constant(.sessions), film: { _ in })
}

extension EnvironmentValues {
    var mainNavigation: MainNavigation {
        get { self[MainNavigationKey.self] }
        set { self[MainNavigationKey.self] = newValue }
    }
}

private struct WithMainBar: ViewModifier {
    let filmsItself: Bool
    @Environment(\.mainNavigation) private var navigation

    func body(content: Content) -> some View {
        content.safeAreaInset(edge: .bottom, spacing: 0) { MainBar(page: navigation.page, onFilm: filmsItself ? nil : { navigation.film(nil) }) }
    }
}

extension View {
    /// `filmsItself`: the page has a button that films, so the bar has none.
    func mainBar(filmsItself: Bool = false) -> some View { modifier(WithMainBar(filmsItself: filmsItself)) }
}
