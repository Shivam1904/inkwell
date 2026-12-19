import XCTest
@testable import InkwellCore

final class DocumentServiceTests: TemporaryFolderTestCase {
    private let service = DocumentService()

    func testSaveWritesContentAndReportsTheNewVersion() throws {
        let path = try write("one", to: "a.md")
        let opened = try service.open(path)
        let saved = try service.save(path: path, content: "two", expectedVersion: opened.version)
        XCTAssertEqual(try read(path), "two")
        XCTAssertNil(saved.conflictCopy)
        XCTAssertEqual(saved.version, service.version(path))
    }

    func testSaveKeepsTheOtherVersionWhenTheFileChangedOnDisk() throws {
        let path = try write("one", to: "a.md")
        let opened = try service.open(path)
        try write("edited elsewhere", to: "a.md")
        let saved = try service.save(path: path, content: "mine", expectedVersion: opened.version)
        XCTAssertEqual(try read(path), "mine")
        XCTAssertEqual(try read(try XCTUnwrap(saved.conflictCopy)), "edited elsewhere")
    }

    func testSavePreservesPermissionsAndSymlinks() throws {
        let path = try write("#!/bin/sh", to: "run.sh")
        try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: path)
        let link = folder.appendingPathComponent("link.sh").path
        try FileManager.default.createSymbolicLink(atPath: link, withDestinationPath: path)
        let opened = try service.open(link)
        _ = try service.save(path: link, content: "changed", expectedVersion: opened.version)
        XCTAssertEqual(try read(path), "changed")
        XCTAssertEqual(try FileManager.default.destinationOfSymbolicLink(atPath: link), path)
        let mode = try FileManager.default.attributesOfItem(atPath: path)[.posixPermissions] as? Int
        XCTAssertEqual(mode, 0o755)
    }

    func testRoundTripKeepsLineEndingsAndByteOrderMark() throws {
        let text = "\u{FEFF}a\r\nb\r\n"
        let path = try write(text, to: "dos.txt")
        let opened = try service.open(path)
        XCTAssertEqual(Data(opened.content.utf8), Data(text.utf8))
    }

    func testCreateNeverReusesAName() throws {
        let first = try service.create(in: folder, name: "Plan.md", content: "1")
        let second = try service.create(in: folder, name: "Plan.md", content: "2")
        XCTAssertEqual(second.path, folder.appendingPathComponent("Plan 2.md").path)
        XCTAssertEqual(try read(first.path), "1")
    }

    func testRenameKeepsTheExtensionAndRefusesATakenName() throws {
        let path = try write("x", to: "a.md")
        try write("y", to: "taken.md")
        XCTAssertThrowsError(try service.rename(path: path, to: "taken", makeUnique: false))
        let unique = try service.rename(path: path, to: "taken", makeUnique: true)
        XCTAssertEqual(unique, folder.appendingPathComponent("taken 2.md").path)
        XCTAssertEqual(try read(folder.appendingPathComponent("taken.md").path), "y")
    }

    func testRenameCannotLeaveTheFolder() throws {
        let path = try write("x", to: "a.md")
        let renamed = try service.rename(path: path, to: "../../b", makeUnique: false)
        XCTAssertEqual((renamed as NSString).deletingLastPathComponent, folder.path)
    }

    func testRenameCanChangeOnlyLetterCase() throws {
        let path = try write("x", to: "a.md")
        XCTAssertEqual(
            try service.rename(path: path, to: "A.md", makeUnique: false),
            folder.appendingPathComponent("A.md").path)
    }

    func testBinaryFilesAreRefused() throws {
        let url = folder.appendingPathComponent("x.dat")
        try Data([1, 0, 2]).write(to: url)
        XCTAssertThrowsError(try service.open(url.path))
    }
}
