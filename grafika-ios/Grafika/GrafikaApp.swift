import SwiftUI

@main
struct GrafikaApp: App {
    var body: some Scene {
        WindowGroup { HomeView() }
    }
}

struct HomeView: View {
    var body: some View {
        NavigationStack {
            Group {
                if Gfx.shared == nil {
                    ContentUnavailableView("這台裝置不能用 Metal", systemImage: "exclamationmark.triangle",
                                           description: Text("範例都要靠顯示晶片畫圖，請改用真的 iPhone 執行。"))
                } else {
                    List {
                        Section("從這裡開始") { row(.triangles) }
                        Section("相機") { row(.filters); row(.cameraTexture); row(.replay) }
                        Section("影片") { row(.recordScene); row(.doublePlay) }
                        Section {
                            NavigationLink { MovieListView() } label: {
                                Label("我的影片", systemImage: "film.stack")
                            }
                        } footer: {
                            Text("改寫自 Google 工程師的 Android 範例集 Grafika（Apache 2.0）。影片都沒有聲音，只存在這支 iPhone 裡。")
                        }
                    }
                }
            }
            .navigationTitle("Grafika")
        }
    }

    private func row(_ example: Example) -> some View {
        NavigationLink { example.screen } label: {
            Label {
                VStack(alignment: .leading, spacing: 2) {
                    Text(example.title)
                    Text(example.summary).font(.subheadline).foregroundStyle(.secondary)
                }
            } icon: { Image(systemName: example.symbol) }
        }
        .accessibilityIdentifier(example.rawValue)
    }
}

/// 六個範例的名稱與白話說明。
enum Example: String {
    case triangles, filters, cameraTexture, replay, recordScene, doublePlay

    var title: String {
        switch self {
        case .triangles: "三角形入門"
        case .filters: "濾鏡相機"
        case .cameraTexture: "相機貼圖"
        case .replay: "回溯錄影"
        case .recordScene: "錄製動畫"
        case .doublePlay: "兩支影片同播"
        }
    }

    var summary: String {
        switch self {
        case .triangles: "拖動三個頂點，看方塊怎麼用三角形拼出來"
        case .filters: "六種即時濾鏡，看到什麼就錄到什麼"
        case .cameraTexture: "把相機畫面貼在一張可以移動、旋轉的紙上"
        case .replay: "先發生，再按儲存，留下剛剛的 7 秒"
        case .recordScene: "一邊播動畫，一邊把它存成影片"
        case .doublePlay: "兩支影片用不同速度一起播"
        }
    }

    var symbol: String {
        switch self {
        case .triangles: "triangle"
        case .filters: "camera.filters"
        case .cameraTexture: "rotate.right"
        case .replay: "gobackward"
        case .recordScene: "record.circle"
        case .doublePlay: "rectangle.split.1x2"
        }
    }

    var explanation: String {
        switch self {
        case .triangles: """
            頂點就是一個角的位置。三個頂點圍出一個三角形，顯示晶片會把中間填滿顏色。

            你只決定三個角的顏色，中間的漸層是晶片自動算的。

            正方形是 2 個三角形。方塊有 6 面，所以是 12 個三角形。遊戲裡的人物也一樣，只是用了幾萬個。

            打開「邊線」看每個三角形，再把「拆開」往右拉，方塊就會散成 12 片。
            """
        case .filters: """
            相機每秒送來約 30 張照片。每張照片有很多小點（像素），濾鏡就是替每個點重新決定顏色的小程式，叫做 shader。

            模糊、銳利、邊緣、浮雕用的是同一支程式：看自己和周圍 8 個點，各乘上一個數字再加起來。換掉那 9 個數字，效果就不同。

            原版 Grafika 錄到的是沒有濾鏡的畫面，這裡改成看到什麼就錄到什麼。
            """
        case .cameraTexture: """
            貼圖就是把一張圖貼到形狀上。這裡的形狀是一張長方形的紙，由 2 個三角形組成，貼上去的是相機的即時畫面。

            移動、旋轉、放大時，照片沒有改變，改變的只有紙的四個角的位置。

            「拉近」則相反：紙不動，只拿照片中間的一小塊來貼。
            """
        case .replay: """
            行車記錄器就是這樣做的。相機一直在錄，但只把最近幾秒放在記憶體，舊的不斷丟掉。按下儲存時，才把手上這段寫成檔案。

            記憶體裡放的是壓縮過的影片，不是一張張照片，所以很省空間。

            壓縮影片只能從「完整畫面」開始播，其他畫面只記錄和前一張的差別。這裡每秒放一張完整畫面，所以存下來會是 7 到 8 秒。
            """
        case .recordScene: """
            動畫先畫在一張看不見的畫布上，再把同一張畫布送去兩個地方：螢幕和影片檔。這樣只要畫一次。

            畫面每秒更新 60 次，影片每兩張拿一張，所以是每秒 30 張。
            """
        case .doublePlay: """
            兩支影片各有自己的解碼器和自己的速度，每次要更新螢幕時，再把兩邊最新的畫面一起畫上去。

            影片是第一次打開時，由這個 App 自己畫出來的。上面那支會越播越快，這是故意的，用來看播放時間準不準。
            """
        }
    }

    var original: String {
        switch self {
        case .triangles: "Simple GL in TextureView（內容重新設計）"
        case .filters: "Show + capture camera"
        case .cameraTexture: "Texture from Camera"
        case .replay: "Continuous capture"
        case .recordScene: "Record GL app"
        case .doublePlay: "Double decode"
        }
    }

    @ViewBuilder var screen: some View {
        switch self {
        case .triangles: TrianglesView()
        case .filters: FilterCameraView()
        case .cameraTexture: CameraTextureView()
        case .replay: ReplayView()
        case .recordScene: RecordSceneView()
        case .doublePlay: DoublePlayView()
        }
    }
}

/// 每個範例共用的版面：上面是畫面，下面是控制項，右上角是說明。
struct ExampleScreen<Canvas: View, Controls: View>: View {
    let example: Example
    @ViewBuilder let canvas: Canvas
    @ViewBuilder let controls: Controls
    @State private var showsHelp = false

    var body: some View {
        VStack(spacing: 0) {
            canvas
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(.black)
                .clipped()
            VStack(spacing: 14) { controls }
                .padding()
                .frame(maxWidth: .infinity)
        }
        .navigationTitle(example.title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            Button("這是什麼", systemImage: "questionmark.circle") { showsHelp = true }
        }
        .sheet(isPresented: $showsHelp) {
            NavigationStack {
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        Text(example.explanation)
                        Text("原版範例：\(example.original)").font(.footnote).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding()
                }
                .navigationTitle(example.title)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { Button("完成") { showsHelp = false } }
            }
            .presentationDetents([.medium, .large])
        }
    }
}
