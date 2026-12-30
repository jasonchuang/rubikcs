# 新 Grafika（Android）

用現在的 Android 做法，重做 [Grafika](https://github.com/ggfan/grafika)（2013 年的相機和圖學範例）裡的六個範例。和魔術方塊 App 沒有關係，只是放在同一個 repo。

| 範例 | Grafika 原版 | 以前怎麼做 | 現在怎麼做 | 程式 |
|---|---|---|---|---|
| 三角形入門 | Simple GL in TextureView | 自己開 OpenGL 環境、寫兩段顯示晶片程式 | Compose 的 `drawVertices`，直接給座標和顏色 | `TriangleScreen.kt` |
| 濾鏡相機 | Show + capture camera | 舊相機 API、OpenGL、編碼器全部自己接，影片沒有濾鏡 | CameraX 加 Media3 特效，只寫每個點怎麼算顏色，影片也有濾鏡 | `FilterCameraScreen.kt`、`PixelFilter.kt` |
| 相機貼圖 | Texture from Camera | 自己算矩陣，決定貼圖畫在哪裡 | `CameraXViewfinder` 當普通元件縮放、旋轉、移動 | `TextureCameraScreen.kt` |
| 回溯錄影 | Continuous capture | 相機先畫進 OpenGL，再交給編碼器 | CameraX 直接送進編碼器；保留 7 秒的部分還是自己寫 | `RewindScreen.kt`、`SurfaceEncoder.kt` |
| 錄製動畫 | Record GL app | 自己切換 OpenGL 的輸出對象 | Compose 的 `GraphicsLayer`；背景用 AGSL（Android 13 以上） | `RecordAnimationScreen.kt` |
| 兩支影片同播 | Double decode | 自己操作解碼器和計算時間 | 兩個 ExoPlayer；示範影片用 Media3 Transformer 產生 | `PlayerScreens.kt`、`DemoMovies.kt` |

- 需要 Android 10 以上。影片都沒有聲音，存在 App 自己的空間。
- 用 Android Studio 開這個資料夾就能執行，或在這裡跑 `./gradlew assembleDebug`。
- 推上 GitHub 時，會在 Android 15 模擬器跑過全部範例（`test/run.sh`）。
- 把 Media3 特效接到相機的官方套件目前只有 alpha 版（1.0.0-alpha04）。

濾鏡的數字和兩支示範影片的畫面照 Grafika 原版（Copyright Google Inc.，Apache License 2.0），程式重新寫過。
