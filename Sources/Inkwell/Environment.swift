import AppKit

/// Where the app keeps its data. INKWELL_HOME moves everything into one folder, for trying the app safely.
struct Environment {
    let stateFolder: URL
    let notesFolder: URL
    let pasteboard: NSPasteboard
    let isIsolated: Bool

    static func current() -> Environment {
        if let home = ProcessInfo.processInfo.environment["INKWELL_HOME"] {
            let root = URL(fileURLWithPath: home)
            return Environment(
                stateFolder: root.appendingPathComponent("state"), notesFolder: root.appendingPathComponent("Notes"),
                pasteboard: NSPasteboard(name: .init("inkwell.isolated")), isIsolated: true)
        }
        let files = FileManager.default
        return Environment(
            stateFolder: files.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("Inkwell"),
            notesFolder: files.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("Notes"),
            pasteboard: .general, isIsolated: false)
    }
}
