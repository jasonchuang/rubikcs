import SwiftUI

@main
struct RubikApp: App {
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            if BundledSite.isEasy {
                // 天空和草地畫滿整個螢幕，網頁自己會避開瀏海和底部橫條
                CubeWebView().background(Color("Sky")).ignoresSafeArea()
            } else {
                ZStack {
                    // 上方接網頁的藍底，下方接網頁的面板底色
                    VStack(spacing: 0) {
                        Color(BundledSite.isPro ? "Cobalt" : "Stage")
                        Color(BundledSite.isPro ? "Paper" : "Panel")
                    }.ignoresSafeArea()
                    CubeWebView().ignoresSafeArea(.container, edges: .bottom)
                }
            }
        }
        .onChange(of: phase, initial: true) {
            // 兩手拿著方塊時不會碰螢幕，別讓它自動變暗
            UIApplication.shared.isIdleTimerDisabled = phase == .active
        }
    }
}
