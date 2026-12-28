import SwiftUI
import TennisCore

/// Every colour of both apps: the colours of the web pages (`common/ui/css/tokens/colors.css`), so the phone, the Watch and the dashboard look
/// like one product. Outdoors (the Watch, the recording screen) is the dark appearance on black; indoors follows the phone.
enum Palette {
    static let background = Color(light: 0xF5F6F3, dark: 0x090B0A)
    static let surface = Color(light: 0xFFFFFF, dark: 0x101412)
    /// Tracks of bars, chips that are not chosen.
    static let sunken = Color(light: 0xECF0ED, dark: 0x212A26)
    /// The edge of a card.
    static let line = Color(light: 0xD5DDD7, dark: 0x27312C)
    /// Between the parts of a card.
    static let hairline = Color(light: 0xE6EBE7, dark: 0x1F2824)
    /// The edge of a button that is not filled.
    static let outline = Color(light: 0xB9C4BD, dark: 0x3F4B45)
    /// The chosen one of a few segments.
    static let pill = Color(light: 0xFFFFFF, dark: 0x2A3530)
    static let ink = Color(light: 0x0B0F0C, dark: 0xEEF2ED)
    static let faint = Color(light: 0x5A655F, dark: 0x9AA59E)
    static let accent = Color(light: 0x0B7453, dark: 0x50D9A8)
    static let onAccent = Color(light: 0xFFFFFF, dark: 0x04261A)

    static let good = accent
    static let warning = Color(light: 0x8F5A08, dark: 0xF0C063)
    static let warningFill = Color(light: 0xF7F0E4, dark: 0x282518)
    static let danger = Color(light: 0xC03A22, dark: 0xFF9576)
    static let dangerFill = Color(light: 0xFBEDEA, dark: 0x2B1D18)
    static let stop = Color(hex: 0xC03A22)
    /// Fills the whole recording screen, to be seen from the court.
    static let alarm = Color(hex: 0xB3261E)
    /// Fills the screen when nobody knows whether the other device still records. White text on it can be read.
    static let doubt = Color(hex: 0x8A4B00)
    /// The dot of a running recording.
    static let recording = Color(hex: 0xFF5A47)

    /// A tennis ball, and what is drawn over a picture from the camera: nothing on a court has this colour.
    static let ball = Color(hex: 0xD9F04A)
    static let onBall = Color(hex: 0x10140A)
}

/// The colours of drawings and charts.
extension Palette {
    /// The ground under a drawing, from top to bottom.
    static let figure = Color(light: 0xFFFFFF, dark: 0x121916)
    static let figureEnd = Color(light: 0xF1F8F4, dark: 0x0C110F)
    static let courtFloor = Color(light: 0xF0F4F1, dark: 0x18201C)
    static let courtLine = Color(light: 0xA3B0A9, dark: 0x55655D)
    static let net = Color(light: 0x51635A, dark: 0xB5C5BD)

    static let jadePale = Color(light: 0xE0F4E9, dark: 0x153025)
    static let jadeSoft = Color(light: 0xA4DFC2, dark: 0x22614A)
    static let jadeMid = Color(light: 0x4DBD8C, dark: 0x30A078)
    static let jade = Color(light: 0x10936A, dark: 0x50D9A8)
    static let coral = Color(light: 0xF08066, dark: 0xFF9576)
    static let coralSoft = Color(light: 0xF6B0A0, dark: 0x8F5643)

    /// Few to many. In both appearances "many" is what stands out from the ground.
    static func density(_ share: Double) -> Color { Color(light: blend(scale.light, share), dark: blend(scale.dark, share)) }
    static let densities = [0, 0.25, 0.5, 0.75, 1].map(density)

    private static let scale: (light: [UInt32], dark: [UInt32]) = ([0xC9EBDA, 0xA4DFC2, 0x4DBD8C, 0x10936A, 0x0A5A44], [0x1B4535, 0x22614A, 0x30A078, 0x50D9A8, 0xBCF7DE])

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
    static let xl: CGFloat = 24
    static let xxl: CGFloat = 32
}

enum Radius {
    static let card: CGFloat = 16
    static let court: CGFloat = 12
    static let button: CGFloat = 12
    static let bar: CGFloat = 4
}

enum Touch {
    static let small: CGFloat = 44
    static let button: CGFloat = 52
    /// For a wet hand in the sun.
    static let field: CGFloat = 64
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
    /// For parts of bars, never for text. "Out" is a miss like "net", so it has the same colour, in stripes.
    var fill: Color {
        switch self {
        case .in: return Palette.jadeSoft
        case .net, .out: return Palette.coralSoft
        case .unsure: return Color(light: 0xC3CEC8, dark: 0x45534C)
        }
    }

    /// Readable as text on a card. Both misses look alike here too; amber is kept for warnings.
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
    init(light: UInt32, dark: UInt32) {
        #if os(watchOS)
        self.init(hex: dark)
        #else
        self.init(uiColor: UIColor { $0.userInterfaceStyle == .dark ? UIColor(Color(hex: dark)) : UIColor(Color(hex: light)) })
        #endif
    }
}
