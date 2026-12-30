# Grafika for iOS

用 iPhone 現在的做法（Metal、AVFoundation、SwiftUI）重做 Google 工程師的 Android 範例集 [Grafika](https://github.com/google/grafika)。需要 iOS 17 以上，和魔術方塊 App 無關。

用 Xcode 打開 `Grafika.xcodeproj`，選自己的 Team，接上 iPhone 後執行。

| 範例 | 原版 | 看哪個檔案 |
|---|---|---|
| 三角形入門 | Simple GL in TextureView（重新設計） | `Examples/TrianglesView.swift` |
| 濾鏡相機 | Show + capture camera | `Examples/FilterCameraView.swift` |
| 相機貼圖 | Texture from Camera | `Examples/CameraTextureView.swift` |
| 回溯錄影 | Continuous capture | `Examples/ReplayView.swift`、`Core/ReplayBuffer.swift` |
| 錄製動畫 | Record GL app | `Examples/RecordSceneView.swift` |
| 兩支影片同播 | Double decode | `Examples/DoublePlayView.swift` |

想從程式開始看，先讀 `Core/Shaders.swift`（顯示晶片執行的小程式），再讀 `Core/Gfx.swift`（把三角形和圖交給晶片）。

- 影片都沒有聲音，存在 App 自己的資料夾，可以從「我的影片」分享出去。
- 模擬器沒有鏡頭，相機範例會改用會動的測試畫面。
- 濾鏡的數字和「八個格子」影片的時間取自原版，原版為 Copyright Google Inc.，Apache License 2.0，見 `LICENSE`。
