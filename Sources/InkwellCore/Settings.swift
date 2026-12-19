import Foundation

public struct Settings: Codable, Equatable {
    public var notesFolder: String
    public var clipboardPaused: Bool
    /// Open tabs and panel layout. The web side owns the format.
    public var session: String?

    public init(notesFolder: String, clipboardPaused: Bool = false, session: String? = nil) {
        self.notesFolder = notesFolder
        self.clipboardPaused = clipboardPaused
        self.session = session
    }
}

public final class SettingsStore {
    private let file: JSONFile<Settings>
    public private(set) var settings: Settings

    public init(file: URL, defaultNotesFolder: URL) {
        self.file = JSONFile(url: file)
        settings = self.file.load() ?? Settings(notesFolder: defaultNotesFolder.path)
    }

    public func update(_ change: (inout Settings) -> Void) throws {
        change(&settings)
        try file.save(settings)
    }
}
