import XCTest
@testable import InkwellCore

final class BackendTests: TemporaryFolderTestCase {
    private var notes: URL { folder.appendingPathComponent("notes") }

    private func makeBackend() -> Backend {
        Backend(stateFolder: folder.appendingPathComponent("state"), defaultNotesFolder: notes)
    }

    private func call(_ backend: Backend, _ method: String, _ params: [String: Any] = [:]) throws -> Any {
        let answered = expectation(description: method)
        var result: Result<Data, Error>?
        backend.handle(method, params: try JSONSerialization.data(withJSONObject: params)) {
            result = $0
            answered.fulfill()
        }
        wait(for: [answered], timeout: 5)
        return try JSONSerialization.jsonObject(with: try XCTUnwrap(result).get(), options: .fragmentsAllowed)
    }

    func testCreatedDocumentAppearsInTheLibraryAndInSearch() throws {
        let backend = makeBackend()
        _ = try call(backend, "create", ["name": "Groceries.md", "content": "buy milk"])
        let library = try XCTUnwrap(call(backend, "library") as? [String: Any])
        let history = try XCTUnwrap(library["history"] as? [[String: Any]])
        XCTAssertEqual(history.map { $0["path"] as? String }, [notes.appendingPathComponent("Groceries.md").path])
        let found = try XCTUnwrap(call(backend, "search", ["text": "MILK"]) as? [String: Any])
        XCTAssertEqual((found["matches"] as? [Any])?.count, 1)
    }

    func testOpeningAFileCountsAsAFolderVisitButRestoringDoesNot() throws {
        let path = try write("x", to: "project/main.swift")
        let backend = makeBackend()
        let names = { () throws -> [String?] in
            let library = try self.call(backend, "library") as? [String: Any]
            return (library?["folders"] as? [[String: Any]] ?? []).map { $0["name"] as? String }
        }
        _ = try call(backend, "open", ["path": path, "isRestore": true])
        XCTAssertEqual(try names(), ["notes"])
        _ = try call(backend, "open", ["path": path])
        XCTAssertEqual(try names(), ["notes", "project"])
        let files = try XCTUnwrap(call(backend, "quickOpenFiles") as? [String])
        XCTAssertEqual(files, [path])
    }

    func testPausedClipboardRecordsNothing() throws {
        let backend = makeBackend()
        _ = try call(backend, "pauseClipboard", ["isPaused": true])
        backend.recordCopy("secret") { XCTFail("recorded while paused") }
        XCTAssertEqual(try XCTUnwrap(call(backend, "clips") as? [Any]).count, 0)
    }
}
