import XCTest
@testable import InkwellCore

final class StoreTests: TemporaryFolderTestCase {
    private var stateFile: URL { folder.appendingPathComponent("state/store.json") }
    private let day: Double = 24 * 60 * 60

    func testHistoryListsNewestFirstAndMarksFilesFromElsewhere() throws {
        let now = Date()
        let old = try write("a", to: "notes/old.md", modified: now - 100)
        let new = try write("b", to: "notes/new.md", modified: now)
        let other = try write("c", to: "other/x.txt", modified: now - 50)
        try write("d", to: "notes/photo.png")
        let store = HistoryStore(file: stateFile)
        try store.recordOpened(other)
        try store.togglePin(old)
        let items = HistoryStore(file: stateFile).items(notesFolder: folder.appendingPathComponent("notes"))
        XCTAssertEqual(items.map(\.path), [new, other, old])
        XCTAssertEqual(items.map(\.isElsewhere), [false, true, false])
        XCTAssertEqual(items.map(\.isPinned), [false, false, true])
    }

    func testHistoryFollowsARenameAndDropsDeletedFiles() throws {
        let path = try write("a", to: "other/a.txt")
        let store = HistoryStore(file: stateFile)
        try store.togglePin(path)
        let moved = folder.appendingPathComponent("other/b.txt").path
        try FileManager.default.moveItem(atPath: path, toPath: moved)
        try store.renamed(from: path, to: moved)
        let notes = folder.appendingPathComponent("notes")
        XCTAssertEqual(store.items(notesFolder: notes).map(\.path), [moved])
        try FileManager.default.removeItem(atPath: moved)
        XCTAssertTrue(store.items(notesFolder: notes).isEmpty)
    }

    func testFoldersRankByFrequencyThenFade() throws {
        for name in ["notes", "often", "recent"] { try write("", to: "\(name)/f.txt") }
        let path = { (name: String) in self.folder.appendingPathComponent(name).path }
        let notes = folder.appendingPathComponent("notes")
        let store = FolderStore(file: stateFile)
        let start = Date()
        for _ in 0..<4 { try store.recordVisit(path("often"), at: start) }
        try store.recordVisit(path("recent"), at: start)
        try store.recordVisit(path("missing"), at: start)
        XCTAssertEqual(store.frequent(notesFolder: notes, at: start).map(\.name), ["notes", "often", "recent"])
        try store.recordVisit(path("recent"), at: start + 30 * day)
        XCTAssertEqual(
            store.frequent(notesFolder: notes, at: start + 30 * day).map(\.name), ["notes", "recent", "often"])
    }

    func testClipboardMovesRepeatsUpAndKeepsPinnedClips() throws {
        let store = ClipboardStore(file: stateFile)
        try store.add("keep me")
        try store.togglePin(try XCTUnwrap(store.summaries().first).id)
        for number in 0..<120 { try store.add("clip \(number)") }
        try store.add("clip 100")
        let clips = ClipboardStore(file: stateFile).summaries()
        XCTAssertEqual(clips.count, 101)
        XCTAssertEqual(clips[0].preview, "keep me")
        XCTAssertEqual(clips[1].preview, "clip 100")
        try store.clear()
        XCTAssertEqual(store.summaries().map(\.preview), ["keep me"])
    }

    func testClipboardIgnoresBlankAndHugeText() throws {
        let store = ClipboardStore(file: stateFile)
        XCTAssertFalse(try store.add(" \n "))
        XCTAssertFalse(try store.add(String(repeating: "x", count: 300 * 1024)))
        XCTAssertTrue(store.summaries().isEmpty)
    }

    func testStateFilesArePrivateAndDamagedOnesAreSetAside() throws {
        try ClipboardStore(file: stateFile).add("secret")
        let mode = try FileManager.default.attributesOfItem(atPath: stateFile.path)[.posixPermissions] as? Int
        XCTAssertEqual(mode, 0o600)
        try Data("not json".utf8).write(to: stateFile)
        XCTAssertTrue(ClipboardStore(file: stateFile).summaries().isEmpty)
        let names = try FileManager.default.contentsOfDirectory(atPath: stateFile.deletingLastPathComponent().path)
        XCTAssertTrue(names.contains { $0.contains("damaged") })
    }
}
