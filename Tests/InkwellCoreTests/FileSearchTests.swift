import XCTest
@testable import InkwellCore

final class FileSearchTests: TemporaryFolderTestCase {
    func testFindsPlainTextWithLineAndUTF16Column() throws {
        let path = try write("first\r\n😀 Needle (x)\r\n", to: "a.txt")
        let result = try FileSearch.run(SearchQuery(text: "needle (x)"), in: [path])
        XCTAssertEqual(result.matches.count, 1)
        XCTAssertEqual(result.matches[0].line, 2)
        XCTAssertEqual(result.matches[0].column, 3)
        XCTAssertTrue(try FileSearch.run(SearchQuery(text: "needle", matchCase: true), in: [path]).matches.isEmpty)
    }

    func testRegexAndInvalidRegex() throws {
        let path = try write("a1 b22", to: "a.txt")
        let result = try FileSearch.run(SearchQuery(text: "[0-9]+", isRegex: true), in: [path])
        XCTAssertEqual(result.matches.map(\.length), [1, 2])
        XCTAssertThrowsError(try FileSearch.run(SearchQuery(text: "(", isRegex: true), in: [path]))
    }

    func testPreviewOfALongLineContainsTheMatch() throws {
        let path = try write(String(repeating: "é", count: 1000) + "needle", to: "a.txt")
        let match = try XCTUnwrap(FileSearch.run(SearchQuery(text: "needle"), in: [path]).matches.first)
        let preview = match.preview as NSString
        XCTAssertEqual(preview.substring(with: NSRange(location: match.previewColumn, length: 6)), "needle")
    }

    func testStopsAtTheLimit() throws {
        let path = try write(String(repeating: "x\n", count: 50), to: "a.txt")
        let result = try FileSearch.run(SearchQuery(text: "x"), in: [path], limit: 10)
        XCTAssertEqual(result.matches.count, 10)
        XCTAssertTrue(result.isTruncated)
    }

    func testIndexSkipsGeneratedAndHiddenFiles() throws {
        try write("", to: "a.md")
        try write("", to: "node_modules/b.js")
        try write("", to: ".git/c")
        try write("", to: "sub/d.txt")
        let names = FileIndex.files(under: folder).map { ($0.path as NSString).lastPathComponent }
        XCTAssertEqual(Set(names), ["a.md", "d.txt"])
    }
}
