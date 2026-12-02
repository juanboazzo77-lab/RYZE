import SwiftUI
import WidgetKit

@main
struct ForzaWidgetBundle: WidgetBundle {
    var body: some Widget {
        TodayWidget()
        ReviewWidget()
        if #available(iOS 16.1, *) {
            RestActivityWidget()
        }
        // Controles del Centro de control y de la pantalla de bloqueo (iOS 18): escanear, foto de comida y peso.
        if #available(iOS 18.0, *) {
            ScanBarcodeControl()
            MealPhotoControl()
            LogWeightControl()
        }
    }
}
