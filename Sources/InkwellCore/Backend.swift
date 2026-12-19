import Foundation

/// Answers the web side's requests. Requests run one at a time, so a save can never overtake another.
public final class Backend {
    public typealias Reply = (Result<Data, Error>) -> Void

    private let queue = DispatchQueue(label: "inkwell.backend", qos: .userInitiated)
    private let documents = DocumentService()
    private let settings: SettingsStore
    private let history: HistoryStore
    private let folders: FolderStore
    private let clipboard: ClipboardStore

    public init(stateFolder: URL, defaultNotesFolder: URL) {
        settings = SettingsStore(
            file: stateFolder.appendingPathComponent("settings.json"), defaultNotesFolder: defaultNotesFolder)
        history = HistoryStore(file: stateFolder.appendingPathComponent("history.json"))
        folders = FolderStore(file: stateFolder.appendingPathComponent("folders.json"))
        clipboard = ClipboardStore(file: stateFolder.appendingPathComponent("clipboard.json"))
    }

    public func handle(_ method: String, params: Data, reply: @escaping Reply) {
        queue.async {
            switch method {
            case "search": self.search(params, reply: reply)
            case "quickOpenFiles": self.quickOpenFiles(reply: reply)
            default: reply(Result { try self.answer(method, Params(params)) })
            }
        }
    }

    /// Records text copied in any app. `changed` runs when the list is different afterwards.
    public func recordCopy(_ text: String, changed: @escaping () -> Void) {
        queue.async {
            guard !self.settings.settings.clipboardPaused else { return }
            if (try? self.clipboard.add(text)) == true { changed() }
        }
    }

    public func clipText(_ id: String) -> String? {
        queue.sync { clipboard.text(of: id) }
    }

    public var isClipboardPaused: Bool {
        queue.sync { settings.settings.clipboardPaused }
    }

    // MARK: - Requests

    private var notesFolder: URL { URL(fileURLWithPath: settings.settings.notesFolder) }

    private func answer(_ method: String, _ params: Params) throws -> Data {
        switch method {
        case "library": return try encode(library())
        case "session": return try encode(settings.settings.session)
        case "saveSession": try settings.update { $0.session = try? params.string("session") }
        case "setNotesFolder":
            let path = try params.string("path")
            try settings.update { $0.notesFolder = path }

        case "open": return try encode(open(params.string("path"), isRestore: params.flag("isRestore")))
        case "save":
            return try encode(documents.save(
                path: params.string("path"), content: params.string("content"),
                expectedVersion: params.string("expectedVersion")))
        case "create":
            let created = try documents.create(
                in: notesFolder, name: params.string("name"), content: params.string("content"))
            try history.recordOpened(created.path)
            return try encode(created)
        case "version": return try encode(documents.version(params.string("path")))
        case "rename":
            let old = try params.string("path")
            let new = try documents.rename(path: old, to: params.string("name"), makeUnique: params.flag("makeUnique"))
            try history.renamed(from: old, to: new)
            return try encode(new)
        case "trash":
            let path = try params.string("path")
            try documents.trash(path)
            try history.forget(path)
        case "togglePin": try history.togglePin(params.string("path"))

        case "folderContents":
            return try encode(FileIndex.children(of: URL(fileURLWithPath: params.string("path"))))
        case "visitFolder": try folders.recordVisit(params.string("path"))
        case "forgetFolder": try folders.forget(params.string("path"))

        case "clips": return try encode(clipboard.summaries())
        case "clipText": return try encode(clipboard.text(of: params.string("id")))
        case "removeClip": try clipboard.remove(params.string("id"))
        case "togglePinClip": try clipboard.togglePin(params.string("id"))
        case "clearClips": try clipboard.clear()
        case "pauseClipboard":
            let isPaused = params.flag("isPaused")
            try settings.update { $0.clipboardPaused = isPaused }
        default: throw BackendError("Unknown request “\(method)”.")
        }
        return Data("null".utf8)
    }

    private struct Library: Codable {
        let notesFolder: String
        let history: [HistoryItem]
        let folders: [FrequentFolder]
    }

    private func library() throws -> Library {
        try FileManager.default.createDirectory(at: notesFolder, withIntermediateDirectories: true)
        return Library(
            notesFolder: notesFolder.path, history: history.items(notesFolder: notesFolder),
            folders: folders.frequent(notesFolder: notesFolder))
    }

    private func open(_ path: String, isRestore: Bool) throws -> OpenedDocument {
        let document = try documents.open(path)
        if !isRestore {
            try history.recordOpened(path)
            try folders.recordVisit((path as NSString).deletingLastPathComponent)
        }
        return document
    }

    /// Searches one folder when given, otherwise every document in the history.
    private func search(_ data: Data, reply: @escaping Reply) {
        do {
            let params = try Params(data)
            let query = SearchQuery(
                text: try params.string("text"), isRegex: params.flag("isRegex"), matchCase: params.flag("matchCase"))
            let folder = (try? params.string("folder")).map { URL(fileURLWithPath: $0) }
            let known = folder == nil ? history.items(notesFolder: notesFolder).map(\.path) : []
            DispatchQueue.global(qos: .userInitiated).async {
                let paths = folder.map { FileIndex.files(under: $0).map(\.path) } ?? known
                reply(Result { try encode(FileSearch.run(query, in: paths)) })
            }
        } catch {
            reply(.failure(error))
        }
    }

    private func quickOpenFiles(reply: @escaping Reply) {
        let known = history.items(notesFolder: notesFolder).map(\.path)
        let home = NSHomeDirectory()
        // Walking the whole home folder would be slow and trigger permission prompts.
        let roots = folders.frequent(notesFolder: notesFolder).filter { !$0.isDefault && !(home + "/").hasPrefix($0.path + "/") }
        DispatchQueue.global(qos: .userInitiated).async {
            var seen = Set(known)
            let nearby = roots.flatMap { FileIndex.files(under: URL(fileURLWithPath: $0.path), limit: 2000) }
                .map(\.path).filter { seen.insert($0).inserted }
            reply(Result { try encode(known + nearby) })
        }
    }
}

private func encode<T: Encodable>(_ value: T) throws -> Data {
    try JSONEncoder().encode(value)
}

/// Named request parameters, checked when they are read.
private struct Params {
    private let values: [String: Any]

    init(_ data: Data) throws {
        guard let values = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw BackendError("The request was not understood.")
        }
        self.values = values
    }

    func string(_ name: String) throws -> String {
        guard let value = values[name] as? String else { throw BackendError("The request is missing “\(name)”.") }
        return value
    }

    func flag(_ name: String) -> Bool { values[name] as? Bool ?? false }
}
