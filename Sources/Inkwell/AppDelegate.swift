import AppKit
import InkwellCore
import WebKit

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate {
    private let environment = Environment.current()
    private lazy var backend = Backend(
        stateFolder: environment.stateFolder, defaultNotesFolder: environment.notesFolder)
    private lazy var bridge = WebBridge(backend: backend)
    private lazy var clipboard = ClipboardMonitor(
        pasteboard: environment.pasteboard, isPaused: backend.isClipboardPaused)
    private var window: NSWindow!
    private var webView: EditorWebView!
    private var isWebReady = false
    private var waitingPaths: [String] = []

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSWindow.allowsAutomaticWindowTabbing = false
        bridge.nativeHandler = { [weak self] in self?.handle($0, $1) }
        makeWindow()
        NSApp.mainMenu = MenuBuilder.build(commands: [], target: self, action: #selector(runCommand))
        clipboard.onCopy = { [weak self] in self?.recordCopy($0) }
        clipboard.onStatusChange = { [weak self] in self?.bridge.emit("clipboardStatus", $0.rawValue) }
        clipboard.start()
        webView.load(URLRequest(url: AssetHandler.home))
        NSApp.activate()
    }

    private func makeWindow() {
        let configuration = WKWebViewConfiguration()
        let assets = Bundle.main.resourceURL!.appendingPathComponent("web")
        configuration.setURLSchemeHandler(AssetHandler(root: assets), forURLScheme: AssetHandler.scheme)
        configuration.userContentController.addScriptMessageHandler(bridge, contentWorld: .page, name: "native")
        webView = EditorWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.underPageBackgroundColor = NSColor(red: 0.11, green: 0.13, blue: 0.16, alpha: 1)
        webView.isInspectable = environment.isIsolated
        webView.onDropFiles = { [weak self] in self?.open($0) }
        bridge.webView = webView

        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1180, height: 760),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered, defer: false)
        window.title = "Inkwell"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.appearance = NSAppearance(named: .darkAqua)
        window.backgroundColor = webView.underPageBackgroundColor
        window.minSize = NSSize(width: 560, height: 360)
        window.isReleasedWhenClosed = false
        window.delegate = self
        window.contentView = webView
        window.center()
        if !environment.isIsolated { window.setFrameAutosaveName("main") }
        window.makeKeyAndOrderFront(nil)
    }

    // MARK: - Requests that need AppKit

    private func handle(_ method: String, _ params: [String: Any]) -> Any? {
        let path = params["path"] as? String ?? ""
        switch method {
        case "ready":
            isWebReady = true
            waitingPaths.forEach { bridge.emit("openPath", $0) }
            waitingPaths = []
        case "setMenu": setMenu(params)
        case "setTitle": window.title = params["title"] as? String ?? "Inkwell"
        case "dragWindow":
            if let event = NSApp.currentEvent { window.performDrag(with: event) }
        case "zoomWindow": window.performZoom(nil)
        case "reveal": NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: path)])
        case "chooseToOpen": chooseToOpen()
        case "chooseNotesFolder": return chooseNotesFolder() ?? NSNull()
        case "copied": recordCopy(params["text"] as? String ?? "")
        case "copyClip": copyClip(params["id"] as? String ?? "")
        case "clipboardStatus": return clipboard.status.rawValue
        case "requestClipboardAccess": clipboard.requestAccess()
        case "pauseClipboard":
            // The backend stores the choice too, so let it answer.
            clipboard.isPaused = params["isPaused"] as? Bool ?? false
            return nil
        default: return nil
        }
        return NSNull()
    }

    private func recordCopy(_ text: String) {
        backend.recordCopy(text) { [weak self] in
            DispatchQueue.main.async { self?.bridge.emit("clipsChanged") }
        }
    }

    private func copyClip(_ id: String) {
        guard let text = backend.clipText(id) else { return }
        clipboard.write(text)
        recordCopy(text)
    }

    private func setMenu(_ params: [String: Any]) {
        guard let list = params["commands"],
              let data = try? JSONSerialization.data(withJSONObject: list),
              let commands = try? JSONDecoder().decode([MenuCommand].self, from: data)
        else { return }
        NSApp.mainMenu = MenuBuilder.build(commands: commands, target: self, action: #selector(runCommand))
    }

    @objc private func runCommand(_ item: NSMenuItem) {
        showWindow()
        bridge.emit("command", item.representedObject as? String ?? "")
    }

    private func chooseToOpen() {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true
        panel.allowsMultipleSelection = true
        panel.beginSheetModal(for: window) { [weak self] response in
            if response == .OK { self?.open(panel.urls) }
        }
    }

    private func chooseNotesFolder() -> String? {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.canCreateDirectories = true
        panel.prompt = "Use This Folder"
        panel.message = "New documents will be saved in this folder."
        return panel.runModal() == .OK ? panel.url?.path : nil
    }

    private func open(_ urls: [URL]) {
        for url in urls {
            var isFolder: ObjCBool = false
            FileManager.default.fileExists(atPath: url.path, isDirectory: &isFolder)
            if isFolder.boolValue {
                bridge.emit("openFolder", url.path)
            } else if isWebReady {
                bridge.emit("openPath", url.path)
            } else {
                waitingPaths.append(url.path)
            }
        }
    }

    // MARK: - App and window

    func application(_ application: NSApplication, open urls: [URL]) {
        if window != nil { showWindow() }
        open(urls)
    }

    func applicationDidBecomeActive(_ notification: Notification) {
        bridge.emit("activated")
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        showWindow()
        return false
    }

    private func showWindow() {
        window.makeKeyAndOrderFront(nil)
    }

    /// Closing only hides the window, so the clipboard history keeps working and reopening is instant.
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        bridge.flush { _ in }
        sender.orderOut(nil)
        return false
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard isWebReady else { return .terminateNow }
        var isAnswered = false
        let finish = { (problem: String?) in
            guard !isAnswered else { return }
            isAnswered = true
            sender.reply(toApplicationShouldTerminate: problem == nil || self.confirmQuit(problem!))
        }
        bridge.flush(completion: finish)
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { finish("The editor did not respond.") }
        return .terminateLater
    }

    private func confirmQuit(_ problem: String) -> Bool {
        showWindow()
        let alert = NSAlert()
        alert.messageText = "Some changes could not be saved"
        alert.informativeText = problem
        alert.addButton(withTitle: "Keep Editing")
        alert.addButton(withTitle: "Quit Anyway")
        return alert.runModal() == .alertSecondButtonReturn
    }

    // MARK: - Web view

    func webView(
        _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
        decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void
    ) {
        decisionHandler(action.request.url?.scheme == AssetHandler.scheme ? .allow : .cancel)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        isWebReady = false
        webView.load(URLRequest(url: AssetHandler.home))
    }
}
