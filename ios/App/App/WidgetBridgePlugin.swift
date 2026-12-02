import Foundation
import Capacitor
import WidgetKit
import ActivityKit
import WebKit

/// Puente entre la web y lo que el teléfono muestra fuera de la app:
/// - los widgets: la web le pasa una foto de datos (JSON) y el plugin la deja en el grupo compartido,
///   donde la lee la extensión de widgets, y pide recargarlos;
/// - el descanso entre series: lo muestra como Live Activity en la pantalla de bloqueo.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setSnapshot", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startRest", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endRest", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeShortcut", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readOldPhotos", returnType: CAPPluginReturnPromise)
    ]

    private static let group = "group.app.forzaai.mobile"
    private static let key = "widgetSnapshot"
    /// Mientras se leen las fotos viejas, para que no se libere a medio camino.
    private var oldPhotosReader: OldPhotosReader?

    /// Las fotos de progreso que se guardaron con la app anterior (la que cargaba la web). Viven en el almacenamiento
    /// interno de esa web dentro del teléfono; la app nueva tiene otro origen y no las ve. Se leen con una vista web
    /// invisible que se hace pasar por esa web (sin internet, con una página que viene adentro de la app). No borra nada.
    @objc func readOldPhotos(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let reader = OldPhotosReader { result in
                self.oldPhotosReader = nil
                switch result {
                case .success(let read):
                    call.resolve(["photos": read.photos, "found": read.found])
                case .failure(let error):
                    call.reject(error.localizedDescription)
                }
            }
            self.oldPhotosReader = reader
            reader.start(in: self.bridge?.viewController?.view)
        }
    }

    @objc func setSnapshot(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else {
            call.reject("Falta json")
            return
        }
        guard let defaults = UserDefaults(suiteName: WidgetBridgePlugin.group) else {
            call.reject("El grupo compartido no está disponible")
            return
        }
        defaults.set(json, forKey: WidgetBridgePlugin.key)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func clear(_ call: CAPPluginCall) {
        UserDefaults(suiteName: WidgetBridgePlugin.group)?.removeObject(forKey: WidgetBridgePlugin.key)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    /// A dónde pidió ir un control del Centro de control o de la pantalla de bloqueo ("scan", "photo" o "weight").
    /// Se entrega una sola vez; si no hay ninguno, el nombre viene vacío.
    @objc func takeShortcut(_ call: CAPPluginCall) {
        call.resolve(["name": ForzaShortcut.take() ?? ""])
    }

    /// Empieza (o actualiza) la cuenta regresiva del descanso en la pantalla de bloqueo.
    @objc func startRest(_ call: CAPPluginCall) {
        guard #available(iOS 16.1, *) else {
            call.resolve(["started": false])
            return
        }
        guard let endsAtMs = call.getDouble("endsAt") else {
            call.reject("Falta endsAt")
            return
        }
        let end = Date(timeIntervalSince1970: endsAtMs / 1000)
        let total = call.getDouble("totalSeconds") ?? max(1, end.timeIntervalSinceNow)
        let started = RestActivityController.start(
            end: end,
            total: total,
            title: call.getString("title") ?? "",
            subtitle: call.getString("subtitle") ?? ""
        )
        call.resolve(["started": started])
    }

    /// Cierra la cuenta regresiva (terminó el descanso o se salió del entrenamiento).
    @objc func endRest(_ call: CAPPluginCall) {
        if #available(iOS 16.1, *) {
            RestActivityController.end()
        }
        call.resolve()
    }
}

@available(iOS 16.1, *)
enum RestActivityController {
    /// Devuelve si hay una actividad mostrándose (nueva o actualizada).
    static func start(end: Date, total: Double, title: String, subtitle: String) -> Bool {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return false }
        let state = RestActivityAttributes.ContentState(endsAt: end, totalSeconds: total)
        if let current = Activity<RestActivityAttributes>.activities.first {
            Task { await current.update(using: state) }
            return true
        }
        let attributes = RestActivityAttributes(title: title, subtitle: subtitle)
        do {
            _ = try Activity<RestActivityAttributes>.request(attributes: attributes, contentState: state, pushType: nil)
            return true
        } catch {
            return false
        }
    }

    static func end() {
        for activity in Activity<RestActivityAttributes>.activities {
            Task { await activity.end(using: nil, dismissalPolicy: .immediate) }
        }
    }
}

/// Abre, en una vista web invisible, el almacenamiento de la web de siempre (https://www.forzaai.app) y devuelve las
/// fotos de progreso que hay ahí. La página es una cadena de acá adentro con esa dirección como base: toma su origen,
/// así que lee los datos de esa web sin pedir nada por internet.
final class OldPhotosReader: NSObject, WKScriptMessageHandler {
    struct Read {
        let photos: [[String: Any]]
        let found: Bool
    }

    private static let handlerName = "forzaOldPhotos"
    private static let origin = "https://www.forzaai.app"
    private static let timeoutSeconds = 25.0

    /// Lee la base de fotos sin crearla si no existe y manda cada foto por separado.
    private static let page = """
    <!doctype html><html><body><script>
    (function () {
      var send = function (m) { window.webkit.messageHandlers.forzaOldPhotos.postMessage(m); };
      var fail = function (e) { send({ type: 'error', message: String((e && e.message) || e) }); };
      try {
        if (location.origin !== 'https://www.forzaai.app') { return fail('origen ' + location.origin); }
        indexedDB.databases().then(function (dbs) {
          var has = dbs.some(function (d) { return d.name === 'forza-progress-photos'; });
          if (!has) { return send({ type: 'done', found: false }); }
          var req = indexedDB.open('forza-progress-photos');
          req.onerror = function () { fail(req.error); };
          req.onsuccess = function () {
            var db = req.result;
            if (!db.objectStoreNames.contains('photos')) { db.close(); return send({ type: 'done', found: false }); }
            var all = db.transaction('photos', 'readonly').objectStore('photos').getAll();
            all.onerror = function () { db.close(); fail(all.error); };
            all.onsuccess = function () {
              db.close();
              all.result.forEach(function (p) { send({ type: 'photo', photo: p }); });
              send({ type: 'done', found: true });
            };
          };
        }).catch(fail);
      } catch (e) { fail(e); }
    })();
    </script></body></html>
    """

    private var webView: WKWebView?
    private var photos: [[String: Any]] = []
    private var finished = false
    private let completion: (Result<Read, Error>) -> Void

    init(completion: @escaping (Result<Read, Error>) -> Void) {
        self.completion = completion
    }

    func start(in host: UIView?) {
        // La configuración por defecto usa el mismo almacenamiento que usaba la app anterior.
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: OldPhotosReader.handlerName)
        let view = WKWebView(frame: CGRect(x: 0, y: 0, width: 1, height: 1), configuration: config)
        view.alpha = 0
        view.isUserInteractionEnabled = false
        host?.addSubview(view)
        webView = view
        view.loadHTMLString(OldPhotosReader.page, baseURL: URL(string: OldPhotosReader.origin + "/"))
        DispatchQueue.main.asyncAfter(deadline: .now() + OldPhotosReader.timeoutSeconds) { [weak self] in
            self?.finish(.failure(NSError(domain: "OldPhotos", code: 1, userInfo: [NSLocalizedDescriptionKey: "Tardó demasiado"])))
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        switch type {
        case "photo":
            if let photo = body["photo"] as? [String: Any] { photos.append(photo) }
        case "done":
            finish(.success(Read(photos: photos, found: (body["found"] as? Bool) ?? false)))
        default:
            let text = (body["message"] as? String) ?? "No se pudo leer"
            finish(.failure(NSError(domain: "OldPhotos", code: 2, userInfo: [NSLocalizedDescriptionKey: text])))
        }
    }

    private func finish(_ result: Result<Read, Error>) {
        guard !finished else { return }
        finished = true
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: OldPhotosReader.handlerName)
        webView?.stopLoading()
        webView?.removeFromSuperview()
        webView = nil
        completion(result)
    }
}
