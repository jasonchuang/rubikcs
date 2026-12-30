import AVKit
import SwiftUI

struct MovieListView: View {
    @State private var movies: [URL] = []

    var body: some View {
        List {
            ForEach(movies, id: \.self) { url in
                NavigationLink(name(url)) { MoviePlayerView(url: url).navigationTitle(name(url)) }
            }
            .onDelete { rows in
                for row in rows { try? FileManager.default.removeItem(at: movies[row]) }
                movies.remove(atOffsets: rows)
            }
        }
        .overlay {
            if movies.isEmpty {
                ContentUnavailableView("還沒有影片", systemImage: "film", description: Text("到濾鏡相機、回溯錄影或錄製動畫錄一段。"))
            }
        }
        .navigationTitle("我的影片")
        .onAppear { movies = Movies.all() }
    }

    private func name(_ url: URL) -> String { url.deletingPathExtension().lastPathComponent }
}

private struct MoviePlayerView: View {
    let url: URL
    @State private var player: AVPlayer?

    var body: some View {
        VideoPlayer(player: player)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ShareLink(item: url) }
            .onAppear {
                if player == nil { player = AVPlayer(url: url) }
                player?.play()
            }
            .onDisappear { player?.pause() }
    }
}
