import AppIntents
import SwiftUI
import WidgetKit

/// Textos de los controles. La extensión no tiene idiomas propios (ver ios/WIDGETS.md): se elige por el idioma del teléfono.
@available(iOS 18.0, *)
enum ControlText {
    private static let table: [String: [String: String]] = [
        "es": ["scan": "Escanear código", "photo": "Foto de comida", "weight": "Registrar peso",
               "scanInfo": "Escaneá el código de barras de un alimento.", "photoInfo": "Sacale una foto a tu comida para registrarla.", "weightInfo": "Cargá tu peso de hoy."],
        "en": ["scan": "Scan barcode", "photo": "Meal photo", "weight": "Log weight",
               "scanInfo": "Scan a food's barcode.", "photoInfo": "Take a photo of your meal to log it.", "weightInfo": "Log today's weight."],
        "pt": ["scan": "Escanear código", "photo": "Foto da refeição", "weight": "Registrar peso",
               "scanInfo": "Escaneie o código de barras de um alimento.", "photoInfo": "Tire uma foto da refeição para registrá-la.", "weightInfo": "Registre o peso de hoje."],
        "it": ["scan": "Scansiona codice", "photo": "Foto del pasto", "weight": "Registra peso",
               "scanInfo": "Scansiona il codice a barre di un alimento.", "photoInfo": "Scatta una foto del pasto per registrarlo.", "weightInfo": "Registra il peso di oggi."],
        "fr": ["scan": "Scanner le code", "photo": "Photo du repas", "weight": "Enregistrer le poids",
               "scanInfo": "Scannez le code-barres d'un aliment.", "photoInfo": "Prenez votre repas en photo pour l'enregistrer.", "weightInfo": "Enregistrez le poids du jour."],
        "de": ["scan": "Code scannen", "photo": "Mahlzeit fotografieren", "weight": "Gewicht eintragen",
               "scanInfo": "Scanne den Barcode eines Lebensmittels.", "photoInfo": "Fotografiere deine Mahlzeit, um sie einzutragen.", "weightInfo": "Trage das heutige Gewicht ein."],
    ]

    static func text(_ key: String) -> String {
        let code = Locale.current.language.languageCode?.identifier ?? "es"
        return (table[code] ?? table["es"]!)[key] ?? ""
    }

    static func resource(_ key: String) -> LocalizedStringResource {
        LocalizedStringResource(String.LocalizationValue(text(key)))
    }
}

/// Escanear el código de barras de un alimento.
@available(iOS 18.0, *)
struct ScanBarcodeControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "app.forzaai.mobile.widget.control.scan") {
            ControlWidgetButton(action: OpenForzaShortcutIntent(destination: "scan")) {
                Label(ControlText.text("scan"), systemImage: "barcode.viewfinder")
            }
        }
        .displayName(ControlText.resource("scan"))
        .description(ControlText.resource("scanInfo"))
    }
}

/// Sacarle una foto a la comida para que la app la calcule.
@available(iOS 18.0, *)
struct MealPhotoControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "app.forzaai.mobile.widget.control.photo") {
            ControlWidgetButton(action: OpenForzaShortcutIntent(destination: "photo")) {
                Label(ControlText.text("photo"), systemImage: "camera.viewfinder")
            }
        }
        .displayName(ControlText.resource("photo"))
        .description(ControlText.resource("photoInfo"))
    }
}

/// Cargar el peso de hoy.
@available(iOS 18.0, *)
struct LogWeightControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "app.forzaai.mobile.widget.control.weight") {
            ControlWidgetButton(action: OpenForzaShortcutIntent(destination: "weight")) {
                Label(ControlText.text("weight"), systemImage: "scalemass")
            }
        }
        .displayName(ControlText.resource("weight"))
        .description(ControlText.resource("weightInfo"))
    }
}
