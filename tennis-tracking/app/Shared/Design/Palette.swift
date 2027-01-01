import SwiftUI
import TennisCore

/// Every colour of both apps. Indoors the phone is a warm grey page under a dark green top; the Watch and the camera screens are always dark.
enum Palette {
    static let background = Color(light: 0xE9EEE7, dark: 0x111715)
    /// A panel of a sheet or a settings screen, a little lighter than the page.
    static let surface = Color(light: 0xF2F5F0, dark: 0x1A211E)
    /// Large things to tap and the buttons that are not the main one.
    static let tile = Color(light: 0xD6DFD5, dark: 0x222B27)
    /// Tracks of bars, squares of the court without a stroke.
    static let sunken = Color(light: 0xD3DBD2, dark: 0x2B3530)
    static let line = Color(light: 0xD0D8CF, dark: 0x2B3530)
    /// Edges, and parts of a chart that are not the point of it.
    static let muted = Color(light: 0xA9BBB0, dark: 0x53645B)
    static let ink = Color(light: 0x0D1512, dark: 0xF1F5F2)
    static let faint = Color(light: 0x4F5B55, dark: 0xA9B6AF)
    /// The main button and what is chosen.
    static let accent = Color(light: 0x0A382B, dark: 0xF1F5F2, watch: 0x50D9A8)
    static let onAccent = Color(light: 0xFFFFFF, dark: 0x07150F, watch: 0x04261A)

    static let good = Color(light: 0x146B50, dark: 0x50D9A8)
    static let warning = Color(light: 0x7D4D05, dark: 0xF0C063)
    static let warningFill = Color(light: 0xEFE3C8, dark: 0x332B17)
    static let danger = Color(light: 0xAF3818, dark: 0xFF8A6B, watch: 0xFF9576)
    static let dangerFill = Color(light: 0xF3DAD1, dark: 0x3A211A)
    /// A button that ends or deletes something. White text on it can be read.
    static let stop = Color(hex: 0xBF4322)
    /// Fills the whole recording screen, to be seen from the court.
    static let alarm = Color(hex: 0x8E2415)
    /// Fills the screen when nobody knows whether the other device still records. White text on it can be read.
    static let doubt = Color(hex: 0x7A4300)
    /// The red dot of every button and label about recording.
    static let recording = Color(hex: 0xFF3B30)

    /// A tennis ball, for strokes marked on the Watch, and what is drawn over a picture from the camera: nothing on a court has this colour.
    static let ball = Color(hex: 0xD9F04A)
    static let onBall = Color(hex: 0x10140A)
}

/// On the dark green top of a page, over the camera and on the Watch: the same in both appearances.
extension Palette {
    static let night = Color(hex: 0x0A382B)
    static let nightGlow = Color(hex: 0x115541)
    static let nightEdge = Color(hex: 0x051F17)
    static let onNight = Color.white
    static let onNightFaint = Color.white.opacity(0.78)
    /// Round buttons and segments on the dark top.
    static let nightGlass = Color.white.opacity(0.13)
    static let nightJade = Color(hex: 0x50D9A8)
    static let nightCoral = Color(hex: 0xFF8A6B)
    static let nightAmber = Color(hex: 0xF0C063)
    static let onNightCoral = Color(hex: 0x2F0C03)
    /// Text on white or on `nightJade`.
    static let nightInk = Color(hex: 0x07291F)
    /// The floating bar at the bottom.
    static let bar = Color(light: 0x0A2B21, dark: 0x26312C)
    /// Behind words over a picture.
    static let scrim = Color(hex: 0x04100C)
    static let scrimPanel = scrim.opacity(0.82)
}

/// The light behind the dial of the Watch. It fades to black at the edge, except when something is wrong.
extension Palette {
    static let glowReady = Color(hex: 0x0D4A38)
    static let glowPlay = Color(hex: 0x0A2F25)
    static let glowMark = Color(hex: 0x3D4A10)
    static let glowStop = Color(hex: 0x3A1510)
    static let glowOver = Color(hex: 0x0F5A44)
    static let glowDoubt = Color(hex: 0x6B3B00)
    static let glowAlarm = Color(hex: 0x6E1E10)
}

/// The colours of drawings and charts.
extension Palette {
    static let courtFloor = Color(light: 0xDCE4DB, dark: 0x1C2521)
    static let courtLine = Color(light: 0x8FA096, dark: 0x5B6B62)
    static let net = Color(light: 0x3E4F46, dark: 0xB5C5BD)

    static let jadePale = Color(light: 0xCADDD1, dark: 0x1B332A)
    static let jadeSoft = Color(light: 0x9DC4B0, dark: 0x22614A)
    static let jadeMid = Color(light: 0x5BA184, dark: 0x30A078)
    /// Balls in.
    static let jade = Color(light: 0x17805F, dark: 0x50D9A8)
    /// Words on `jade` and `coral`.
    static let onFill = Color(light: 0xFFFFFF, dark: 0x07150F)
    /// Misses.
    static let coral = Color(light: 0xD4512F, dark: 0xFF8A6B)
    static let coralSoft = Color(light: 0xF0B7A5, dark: 0x8F5643)

    /// Few to many. In both appearances "many" is what stands out from the ground.
    static func density(_ share: Double) -> Color { Color(light: blend(scale.light, share), dark: blend(scale.dark, share)) }

    private static let scale: (light: [UInt32], dark: [UInt32]) = ([0xBAD3C5, 0x92BDA9, 0x68A68B, 0x3D9074, 0x17805F], [0x1F3D32, 0x235443, 0x2F7E62, 0x3FAB85, 0x50D9A8])

    private static func blend(_ colors: [UInt32], _ share: Double) -> UInt32 {
        let place: Double = min(1, max(0, share)) * Double(colors.count - 1)
        let index = min(Int(place), colors.count - 2)
        let rest: Double = place - Double(index)
        func channel(_ shift: UInt32) -> UInt32 {
            let from = Double(colors[index] >> shift & 0xFF)
            let to = Double(colors[index + 1] >> shift & 0xFF)
            return UInt32((from + (to - from) * rest).rounded()) << shift
        }
        return channel(16) | channel(8) | channel(0)
    }
}

enum Space {
    static let xs: CGFloat = 4
    static let s: CGFloat = 8
    static let m: CGFloat = 12
    static let l: CGFloat = 16
    /// From the edge of the screen to the words of a main page.
    static let page: CGFloat = 20
    static let xl: CGFloat = 24
}

enum Radius {
    /// The page under the dark top.
    static let page: CGFloat = 28
    static let card: CGFloat = 22
    static let tile: CGFloat = 24
    /// A court and every large picture, see `roundedPicture`.
    static let court: CGFloat = 14
    /// A small one in a row.
    static let picture: CGFloat = 12
    static let button: CGFloat = 18
    static let bar: CGFloat = 4
}

enum Touch {
    static let small: CGFloat = 44
    /// The bar at the bottom of the three main pages.
    static let bar: CGFloat = 64
    static let button: CGFloat = 52
    /// For a wet hand in the sun.
    static let field: CGFloat = 64
}

/// The tiles behind the white signs of rows, the same in both appearances.
extension Palette {
    static let signNight = Color(hex: 0x115541)
    static let signJade = Color(hex: 0x17805F)
    static let signBlue = Color(hex: 0x1F7FA8)
    static let signViolet = Color(hex: 0x6C69E0)
    static let signAmber = Color(hex: 0xA8650A)
    static let signCoral = Color(hex: 0xD4512F)
    static let signRed = Color(hex: 0xBF3A34)
    static let signGrey = Color(hex: 0x5E6E66)
}

extension StrokeKind {
    /// The same colours as on the dashboard. Always drawn with `KindMark`, so colour is never the only sign.
    var color: Color {
        switch self {
        case .forehand: return Color(light: 0x1F7FA8, dark: 0x3FA9C8)
        case .backhand: return Color(light: 0xDD5535, dark: 0xF58464)
        case .forehandVolley: return Color(light: 0x10936A, dark: 0x50D9A8)
        case .backhandVolley: return Color(light: 0xB04A86, dark: 0xF4BCE2)
        case .overhead: return Color(light: 0x6C69E0, dark: 0xA3A0FF)
        case .none, .unknown: return Palette.faint
        }
    }
}

extension ShotOutcome {
    /// For parts of bars, never for text. "Net" is a miss like "out", so it has the same colour, in stripes.
    var fill: Color {
        switch self {
        case .in: return Palette.jade
        case .net, .out: return Palette.coral
        case .unsure: return Palette.muted
        }
    }

    /// Readable as text on the page. Both misses look alike here too; amber is kept for warnings.
    var ink: Color {
        switch self {
        case .in: return Palette.good
        case .net, .out: return Palette.danger
        case .unsure: return Palette.faint
        }
    }
}

extension Color {
    init(hex: UInt32) {
        self.init(.sRGB, red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }

    /// The Watch has no light appearance.
    init(light: UInt32, dark: UInt32, watch: UInt32? = nil) {
        #if os(watchOS)
        self.init(hex: watch ?? dark)
        #else
        self.init(uiColor: UIColor { $0.userInterfaceStyle == .dark ? UIColor(Color(hex: dark)) : UIColor(Color(hex: light)) })
        #endif
    }
}
