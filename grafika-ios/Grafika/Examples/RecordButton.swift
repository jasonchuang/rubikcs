import SwiftUI

/// 開始與停止錄影，並顯示結果。離開畫面或 App 時會自動停止並存檔。
struct RecordButton: View {
    @ObservedObject var recorder: Recorder
    let name: String
    let latest: LatestPicture
    @Environment(\.scenePhase) private var phase

    var body: some View {
        VStack(spacing: 8) {
            Button {
                if recorder.isRecording {
                    recorder.stop()
                } else if let texture = latest.value?.texture {
                    recorder.start(name: name, width: texture.width, height: texture.height)
                }
            } label: {
                Label(recorder.isRecording ? "停止並儲存" : "開始錄影",
                      systemImage: recorder.isRecording ? "stop.fill" : "record.circle")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .tint(recorder.isRecording ? .red : .accentColor)
            Text(recorder.message ?? " ").font(.footnote).foregroundStyle(.secondary)
        }
        .onDisappear { recorder.stop() }
        .onChange(of: phase) { if phase != .active { recorder.stop() } }
    }
}
