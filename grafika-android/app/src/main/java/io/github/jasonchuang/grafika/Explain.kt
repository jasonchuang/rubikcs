package io.github.jasonchuang.grafika

class Notes(val plain: String, val before: String, val now: String)

/** 每個範例的白話說明。 */
object Explain {
    val triangle = Notes(
        plain = "頂點就是一個角的座標。三個頂點圍成一個三角形，兩個三角形拼成一個正方形，方塊有 6 面，所以是 12 個三角形。手機裡所有 3D 畫面都是這樣拼的。",
        before = "Grafika 先開一個 OpenGL 環境，再寫兩段在顯示晶片上跑的小程式，最後把座標一個個塞進記憶體，才看得到一個三角形。",
        now = "底層還是三角形。這裡用 Compose 的 drawVertices，直接給座標和顏色就能畫。做遊戲或載入 3D 模型時，通常用 Filament 或 Unity，連座標都不用自己寫。",
    )
    val filter = Notes(
        plain = "模糊、銳利、邊緣、浮雕其實是同一招：每個點都看看自己和周圍 8 個點，乘上不同的比重再加起來。換一組數字，就是另一種濾鏡。",
        before = "Grafika 自己接相機、自己管 OpenGL 環境和編碼器，跨三條執行緒傳畫面，光是這個範例就用到十幾個檔案。而且濾鏡只套在預覽，錄下來的影片沒有濾鏡。",
        now = "CameraX 管相機和錄影，Media3 管特效。我們只寫「每個點怎麼算顏色」那一小段。預覽和影片用同一份結果，所以錄下來就有濾鏡。連接兩者的官方套件目前還是 alpha 版。",
    )
    val texture = Notes(
        plain = "貼圖就是貼在形狀表面的圖片。這裡把相機的即時畫面當成貼圖，所以可以像貼紙一樣縮小、旋轉、搬走。",
        before = "Grafika 把相機畫面收成 OpenGL 貼圖，自己算矩陣，決定兩個三角形要畫在哪裡、轉幾度。",
        now = "CameraXViewfinder 就是一個普通的畫面元件，縮放、旋轉、移動都是一行設定，系統會在背後算矩陣和三角形。",
    )
    val rewind = Notes(
        plain = "像行車紀錄器：一直錄，但只留最近 7 秒在記憶體。看到精彩的才按下去，剛剛發生的事就存下來了。",
        before = "Grafika 用已經淘汰的舊相機 API，先把畫面畫進 OpenGL，再轉手交給編碼器。",
        now = "CameraX 直接把畫面送進編碼器，中間不用 OpenGL。「保留最近 7 秒」沒有現成元件，還是要自己寫，做法和以前很像：影片只能從完整的一格開始播，所以每次都從完整的那一格切。",
    )
    val record = Notes(
        plain = "動畫先記在一張看不見的畫布上，再把同一張畫布給螢幕看，也交給影片，所以兩邊一定一樣。螢幕每一格都更新，影片每秒只取大約 30 格。",
        before = "Grafika 示範了三種做法：畫兩次、先畫到看不見的畫布、直接複製螢幕。每種都要自己切換 OpenGL 的輸出對象，其中一種還沒做好。",
        now = "Compose 的 GraphicsLayer 就是那張看不見的畫布，畫好可以貼到螢幕，也可以變成圖片交給編碼器。背景的波紋是 AGSL（Android 13 以上），每個點自己算顏色，完全不用想三角形。",
    )
    val doublePlay = Notes(
        plain = "兩支影片都是 App 第一次打開這頁時自己產生的，不是下載來的。左邊的方格會越跳越快，右邊的方塊會來回滑動。",
        before = "Grafika 自己操作解碼器、自己算每一格該在什麼時候出現，產生影片也要另外寫一套 OpenGL 加編碼器。",
        now = "播放交給兩個 ExoPlayer。產生影片用 Media3 Transformer，我們只寫「第幾秒畫什麼」。",
    )
    val movies = Notes(
        plain = "影片存在這個 App 自己的空間，移除 App 就會一起消失。想留下來，請按分享存到別的地方。影片都沒有聲音。",
        before = "Grafika 只能從清單選檔案播放，要拿出影片得接電腦下指令。",
        now = "播放用 ExoPlayer，分享用系統的分享選單。",
    )
}
