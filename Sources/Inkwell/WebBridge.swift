import InkwellCore
import WebKit

/// Carries requests from the web side to the backend, and events the other way. Values travel as JSON text.
final class WebBridge: NSObject, WKScriptMessageHandlerWithReply {
    /// Requests that need AppKit. Returns nil for anything the backend should answer.
    var nativeHandler: ((String, [String: Any]) -> Any?)?
    weak var webView: WKWebView?
    private let backend: Backend

    init(backend: Backend) {
        self.backend = backend
    }

    @MainActor
    func userContentController(
        _ controller: WKUserContentController, didReceive message: WKScriptMessage,
        replyHandler: @escaping @MainActor @Sendable (Any?, String?) -> Void
    ) {
        guard let body = message.body as? [String: Any], let method = body["method"] as? String,
              let params = (body["params"] as? String)?.data(using: .utf8)
        else { return replyHandler(nil, "The request was not understood.") }

        let values = (try? JSONSerialization.jsonObject(with: params)) as? [String: Any] ?? [:]
        if let answer = nativeHandler?(method, values) {
            let data = try? JSONSerialization.data(withJSONObject: answer, options: .fragmentsAllowed)
            return replyHandler(data.map { String(decoding: $0, as: UTF8.self) } ?? "null", nil)
        }
        backend.handle(method, params: params) { result in
            DispatchQueue.main.async {
                switch result {
                case .success(let data): replyHandler(String(decoding: data, as: UTF8.self), nil)
                case .failure(let error): replyHandler(nil, error.localizedDescription)
                }
            }
        }
    }

    func emit(_ event: String, _ payload: Any = NSNull()) {
        webView?.callAsyncJavaScript(
            "window.inkwell?.receive(event, payload)", arguments: ["event": event, "payload": payload],
            in: nil, in: .page)
    }

    /// Saves everything that is still pending. Gives an explanation when something could not be saved.
    func flush(completion: @escaping (String?) -> Void) {
        guard let webView else { return completion(nil) }
        webView.callAsyncJavaScript("return await window.inkwell?.flush()", arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value): completion(value as? String)
            case .failure: completion("The editor did not respond.")
            }
        }
    }
}
