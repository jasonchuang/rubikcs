import SwiftUI

@MainActor
private final class ReplayModel: ObservableObject {
    static let seconds = 7.0
    @Published var message: String?
    @Published var isSaving = false
    let latest = LatestPicture(nil)
    let replay = ReplayRecorder(seconds: seconds)
    let camera: Camera

    init() {
        let latest = self.latest, replay = self.replay
        camera = Camera { buffer, time in
            latest.value = Gfx.shared?.picture(from: buffer)
            replay.append(buffer, at: time)
        }
    }

    func save() {
        isSaving = true
        Task {
            message = await replay.save(to: Movies.newURL("回溯")) ? "已存到「我的影片」" : "這段沒有存成功"
            isSaving = false
        }
    }
}

struct ReplayView: View {
    @StateObject private var model = ReplayModel()

    var body: some View {
        ExampleScreen(example: .replay) {
            ZStack {
                PictureView(latest: model.latest)
                CameraNotice(camera: model.camera)
            }
        } controls: {
            TimelineView(.periodic(from: .now, by: 0.25)) { _ in
                let span = model.replay.span
                VStack(alignment: .leading) {
                    Text("手上有最近 \(span, specifier: "%.1f") 秒").monospacedDigit()
                    ProgressView(value: min(span / ReplayModel.seconds, 1))
                }
            }
            Button {
                model.save()
            } label: {
                Label("儲存剛剛的 7 秒", systemImage: "square.and.arrow.down").frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .disabled(model.isSaving)
            Text(model.message ?? " ").font(.footnote).foregroundStyle(.secondary)
        }
        .onAppear { model.camera.start() }
        .onDisappear { model.camera.stop() }
    }
}
