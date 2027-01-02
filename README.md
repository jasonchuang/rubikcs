# rubikcs

線上版：https://jasonchuang.github.io/rubikcs/

給初學者的三階魔術方塊解題網頁。用鏡頭掃描六個面（也可以拍照或自己點選顏色），網頁用分層解法分八個階段，一步步示範並說明怎麼轉；每個階段可以拍照檢查有沒有轉錯。也可以切換成約 20 步的最短解法、選擇習慣哪一色朝下，或用手指滑動自己玩。首頁有兩個入口：「幫我解開」和「教我方法」。每一步會用瀏覽器內建的語音唸出來（可關閉），過關時會慶祝。「教我方法」把解法拆成八招，每招練三次，提示越來越少；學會的招式，解真的方塊時會先讓人自己試。

- `docs/index.html`：整個網頁，不需要安裝或建置，用瀏覽器打開即可。顏色辨識和解法都在瀏覽器裡計算，鏡頭畫面和照片不會上傳。
- `docs/easy/`：給小學生的簡單版「方塊小幫手」。只有拍六面、跟著箭頭轉（約 20 步）兩件事。`core.js` 是從 `docs/index.html` 複製的演算法，要改就兩邊一起改（測試會檢查）；`kid.js` 判斷照片是哪一面、選好轉的拿法；`cube3.js` 畫立體方塊。`huninn.woff2` 是 [Huninn](https://github.com/justfont/Huninn) 字型（SIL OFL 1.1）只留用到的字，改了文字要重新產生。
- `docs/two/`：給初學者的二階（2×2）版「2×2 方塊小幫手」。拍六面或自己點顏色，跟著箭頭轉，最多 11 步，而且只轉上、右、前三層。`two.js` 是方塊模型、最短解法和顏色辨識（直接找出最接近照片、又真的拼得出來的方塊），`cube2.js` 畫立體方塊；獨立運作，不依賴其他頁面。`huninn.woff2` 同樣只留用到的字。
- `docs/four/`：四階（4×4）版「4×4 方塊小幫手」。拍六面或自己點顏色，分三段教：拼中間、配對邊、當三階轉，平均約 63 步。`four.js` 是方塊模型、解法和顏色辨識，最後一段用 `docs/easy/core.js` 的三階解法；`cube4.js` 畫立體方塊。`huninn.woff2` 同樣只留用到的字。
- `docs/teen/`：給中學生的「速解特訓」。掃描方塊後用 CFOP（十字、F2L、OLL、PLL）示範解法，另有公式抽考、手順練習和比賽計時器。`flow.js` 把公式接成一串，算出每步用哪根手指、哪裡換握；`cfop.js` 是 CFOP 解題，公式取自 `docs/algs.js`；`timer.js` 算平均；`cube.js` 畫方塊和播放公式；`scan.js` 拍六面，辨識沿用 `docs/easy/` 的 `core.js` 和 `kid.js`。成績只存在瀏覽器裡。
- `docs/pro/`：給背完公式、卡在 40 秒上下的人的「突破 40 秒」。先量整顆的四段時間和單條公式，分出認圖、手轉、停頓各花幾秒，再排當天的練習（卡住的幾步、公式銜接、F2L 不停轉、十字預想）。`coach.js` 是計算，`gocube.js` 連藍牙方塊（`goCore` 和 App 分支的 `docs/index.html` 相同），`index.html` 是畫面；公式、解法、指法和方塊圖沿用 `docs/algs.js`、`docs/easy/core.js` 和 `docs/teen/`。紀錄只存在瀏覽器裡。
- `docs/yangjin/`：和魔術方塊無關的「陽金3P 騎前模擬」，陽明山單車路線的 3D 坡度預覽，不會包進 App（清單在 `android/app/build.gradle` 和 `ios/Rubik.xcodeproj`）。`app.js` 是畫面和玩法，`data.js` 是路線和高程（來源與授權寫在頁面最下方），`three.min.js` 是 three.js 0.160.0（MIT）。
- `docs/europe/`：和方塊無關的「冬日歐洲漫遊」，第三人稱走逛巴黎、柏林、慕尼黑、赫爾辛基、羅瓦涅米。不會包進 App。地圖資料（`par.js`、`ber.js`、`muc.js`、`hel.js`、`rov.js`）是 OpenStreetMap 衍生資料，以 ODbL 1.0 授權，說明見 `docs/europe/LICENSES.txt`。
- `docs/algs.js`：公式大全的資料（入門、F2L 41 條、OLL 57 條、PLL 21 條）。圖和動畫都由公式反推，要改公式只改這個檔案。
- `ios/`：三個 iPhone App，直接內附 `docs`。用 Xcode 打開 `ios/Rubik.xcodeproj`，在上方選「懶人版」（方塊小幫手，從 `docs/easy` 開始）、「突破40秒」（從 `docs/pro` 開始）或「完整版」（魔術方塊，從 `docs/index.html` 開始）執行。三個 App 共用 `ios/RubikApp` 的程式，可以同時裝。
- `android/`：同樣三個 App 的 Android 版（方塊小幫手、突破 40 秒、魔術方塊），一樣直接內附 `docs`，可以同時裝，需要 Android 8 以上。`./gradlew assembleDebug` 會編譯三個；`smoke/smoke.mjs` 在模擬器上實際操作。正式安裝檔的簽章鑰匙不在 repo 裡，換鑰匙簽的檔案不能蓋過舊的更新。
- GoCube 藍牙方塊：在 App（或電腦、Android 的 Chrome）連上後，解題會跟著真方塊走，轉錯會提醒怎麼轉回來。
- `test/`：公式、解題演算法、顏色辨識和檢查點的測試，用 `node --test` 執行（Node 20 以上）。
