import AVFoundation
import SwiftUI

@MainActor
private final class FilterCameraModel: ObservableObject {
    struct Settings { var filter = Filter.edges; var split: Float = 0 }

    @Published var filter = Filter.edges { didSet { update() } }
    @Published var compares = false { didSet { update() } }
    let latest = LatestPicture(nil)
    let recorder = Recorder()
    let camera: Camera
    private let settings = Shared(Settings())

    init() {
        let latest = self.latest, recorder = self.recorder, settings = self.settings
        let pool = Shared<PicturePool?>(nil)
        camera = Camera { buffer, time in
            guard let gfx = Gfx.shared, let source = gfx.picture(from: buffer) else { return }
            let canvas = pool.value ?? PicturePool(width: source.texture.width, height: source.texture.height)
            pool.value = canvas
            let now = settings.value
            guard let result = gfx.render(into: canvas, draw: {
                gfx.draw(source, filter: now.filter, split: now.split, on: $0)
            }) else { return }
            latest.value = result                    // 給螢幕
            recorder.append(result, at: time)        // 同一張給影片
        }
    }

    private func update() { settings.value = Settings(filter: filter, split: compares ? 0.5 : 0) }
}

struct FilterCameraView: View {
    @StateObject private var model = FilterCameraModel()

    var body: some View {
        ExampleScreen(example: .filters) {
            ZStack {
                PictureView(latest: model.latest)
                CameraNotice(camera: model.camera)
            }
        } controls: {
            Picker("濾鏡", selection: $model.filter) {
                ForEach(Filter.allCases) { Text($0.rawValue) }
            }
            .pickerStyle(.segmented)
            HStack {
                Toggle("左半邊顯示原圖", isOn: $model.compares)
                Button("換鏡頭", systemImage: "arrow.triangle.2.circlepath.camera") { model.camera.flip() }
                    .labelStyle(.iconOnly).padding(.leading)
            }
            RecordButton(recorder: model.recorder, name: "濾鏡", latest: model.latest)
        }
        .onAppear { model.camera.start() }
        .onDisappear { model.camera.stop() }
    }
}
