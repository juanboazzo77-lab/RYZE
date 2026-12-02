import AppIntents
import Foundation

/// Lo que dejan los controles del iPhone (Centro de control y pantalla de bloqueo, desde iOS 18) para que la app,
/// al abrirse, vaya directo a esa pantalla. Lo comparten la app y la extensión: el sistema ejecuta `perform()` dentro
/// de la app cuando el control la abre, así que el archivo tiene que estar en los dos destinos.
enum ForzaShortcut {
    static let group = "group.app.forzaai.mobile"
    static let nameKey = "pendingShortcut"
    static let atKey = "pendingShortcutAt"

    /// Los destinos que entiende la app: `scan` (código de barras), `photo` (foto de la comida) y `weight`.
    static let names = ["scan", "photo", "weight"]

    /// Anota a dónde ir.
    static func leave(_ name: String) {
        guard names.contains(name), let defaults = UserDefaults(suiteName: group) else { return }
        defaults.set(name, forKey: nameKey)
        defaults.set(Date().timeIntervalSince1970, forKey: atKey)
    }

    /// Devuelve a dónde ir (una sola vez). Si pasó demasiado desde que se tocó el control, ya no vale.
    static func take(maxAge: TimeInterval = 20) -> String? {
        guard let defaults = UserDefaults(suiteName: group) else { return nil }
        let name = defaults.string(forKey: nameKey)
        let at = defaults.double(forKey: atKey)
        defaults.removeObject(forKey: nameKey)
        defaults.removeObject(forKey: atKey)
        guard let name, names.contains(name), Date().timeIntervalSince1970 - at <= maxAge else { return nil }
        return name
    }
}

/// Abre la app y le deja dicho a qué pantalla ir. Lo usan los botones de los controles.
@available(iOS 18.0, *)
struct OpenForzaShortcutIntent: AppIntent {
    static let title: LocalizedStringResource = "Abrir Forza AI"
    static let openAppWhenRun: Bool = true

    @Parameter(title: "Destino", default: "")
    var destination: String

    init() {}

    init(destination: String) {
        self.destination = destination
    }

    func perform() async throws -> some IntentResult {
        ForzaShortcut.leave(destination)
        return .result()
    }
}
