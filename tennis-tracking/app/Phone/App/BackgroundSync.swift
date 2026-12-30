/// The player records a result, leaves the app and opens the web page: the last changes go out in the time the system still gives.
@MainActor
enum BackgroundSync {
    static func finish(_ cloud: CloudCenter) {
        let time = BackgroundTime("sync") { cloud.stop() }
        Task {
            await cloud.hurry()
            time.end()
        }
    }
}
