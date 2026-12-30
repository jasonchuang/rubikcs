import SwiftUI
import simd

struct TrianglesView: View {
    enum Shape: String, CaseIterable { case triangle = "三角形", square = "正方形", cube = "方塊" }

    @State private var shape = Shape.triangle
    @State private var corners: [SIMD2<Float>] = [SIMD2(0, 0.75), SIMD2(-0.75, -0.6), SIMD2(0.75, -0.6)]
    @State private var showsEdges = true
    @State private var explode: Float = 0
    @State private var turn = SIMD2<Float>(0.6, 0.5)     // 左右、上下轉了多少
    @State private var turnAtStart: SIMD2<Float>?

    var body: some View {
        ExampleScreen(example: .triangles) {
            GeometryReader { space in
                ZStack {
                    canvas
                    if shape == .triangle {
                        ForEach(0..<3, id: \.self) { handle($0, in: space.size) }
                    }
                }
                .coordinateSpace(.named("canvas"))
            }
        } controls: {
            Picker("形狀", selection: $shape) {
                ForEach(Shape.allCases, id: \.self) { Text($0.rawValue) }
            }
            .pickerStyle(.segmented)
            Text(caption).font(.callout).frame(maxWidth: .infinity, alignment: .leading)
            Toggle("邊線", isOn: $showsEdges)
            HStack {
                Text("拆開")
                Slider(value: $explode, in: 0...1).accessibilityLabel("拆開")
            }
            .disabled(shape == .triangle)
        }
    }

    private var caption: String {
        switch shape {
        case .triangle: "3 個頂點，1 個三角形。拖動圓點，數字就是它的位置。"
        case .square: "正方形是 2 個三角形，共 6 個頂點。"
        case .cube: "6 個面，每面 2 個，共 12 個三角形。在畫面上滑動可以轉它。"
        }
    }

    private var canvas: some View {
        MetalCanvas(depth: true) { encoder, aspect in
            var uniforms = SolidUniforms(edgeWidth: showsEdges ? 5 : 0)
            let vertices: [SolidVertex]
            switch shape {
            case .triangle:
                vertices = Mesh.triangle(corners)
                uniforms.transform = .fit(1, in: aspect)
            case .square:
                vertices = Mesh.square(explode: explode)
                uniforms.transform = .fit(1, in: aspect)
            case .cube:
                vertices = Mesh.cube(explode: explode)
                // 畫面比較窄時，離遠一點才放得下
                let distance = 5.5 / min(1, aspect)
                uniforms.transform = simd_float4x4.perspective(fieldOfView: 0.75, aspect: aspect, near: 0.1, far: 50)
                    * simd_float4x4.translation(0, 0, -distance)
                    * simd_float4x4.rotation(turn.y, axis: SIMD3(1, 0, 0))
                    * simd_float4x4.rotation(turn.x, axis: SIMD3(0, 1, 0))
            }
            Gfx.shared?.drawTriangles(vertices, uniforms, depth: true, on: encoder)
            return []
        }
        .gesture(DragGesture().onChanged { drag in
            let start = turnAtStart ?? turn
            turnAtStart = start
            turn.x = start.x + Float(drag.translation.width) / 120
            turn.y = min(max(start.y + Float(drag.translation.height) / 120, -1.5), 1.5)
        }.onEnded { _ in turnAtStart = nil }, including: shape == .cube ? .all : .none)
        .accessibilityLabel(shape.rawValue)
    }

    /// 可以拖動的頂點，旁邊寫著座標。
    private func handle(_ index: Int, in size: CGSize) -> some View {
        let half = min(size.width, size.height) / 2     // 短邊的一半是 1
        let corner = corners[index]
        let point = CGPoint(x: size.width / 2 + CGFloat(corner.x) * half, y: size.height / 2 - CGFloat(corner.y) * half)
        return Circle()
            .fill(.white)
            .frame(width: 22, height: 22)
            .padding(16)
            .contentShape(.circle)
            .overlay(alignment: .top) {
                Text(String(format: "%.2f, %.2f", corner.x, corner.y))
                    .font(.caption.monospacedDigit()).fixedSize()
                    .foregroundStyle(.white).offset(y: -4)
            }
            .gesture(DragGesture(minimumDistance: 0, coordinateSpace: .named("canvas")).onChanged { drag in
                corners[index] = SIMD2(min(max(Float((drag.location.x - size.width / 2) / half), -0.9), 0.9),
                                       min(max(Float((size.height / 2 - drag.location.y) / half), -0.9), 0.9))
            })
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("頂點\(index)")
            .position(point)
    }
}

/// 用三角形拼出形狀。每三個頂點是一個三角形。
enum Mesh {
    static func triangle(_ corners: [SIMD2<Float>]) -> [SolidVertex] {
        let colors: [SIMD3<Float>] = [SIMD3(0.95, 0.26, 0.21), SIMD3(0.18, 0.75, 0.35), SIMD3(0.16, 0.45, 0.95)]
        return zip(corners, colors).map { SolidVertex($0.x, $0.y, color: $1) }
    }

    static func square(explode: Float) -> [SolidVertex] {
        face(normal: SIMD3(0, 0, 1), up: SIMD3(0, 1, 0), size: 0.65, lift: 0, explode: explode * 0.35, color: SIMD3(0.16, 0.45, 0.95))
    }

    static func cube(explode: Float) -> [SolidVertex] {
        let x = SIMD3<Float>(1, 0, 0), y = SIMD3<Float>(0, 1, 0), z = SIMD3<Float>(0, 0, 1)
        // 六面：方向、哪邊朝上、魔術方塊的顏色
        let faces: [(SIMD3<Float>, SIMD3<Float>, SIMD3<Float>)] = [
            (z, y, SIMD3(0.10, 0.62, 0.30)), (-z, y, SIMD3(0.12, 0.36, 0.80)),
            (x, y, SIMD3(0.80, 0.16, 0.16)), (-x, y, SIMD3(0.95, 0.50, 0.10)),
            (y, -z, SIMD3(0.88, 0.88, 0.88)), (-y, z, SIMD3(0.95, 0.80, 0.12)),
        ]
        return faces.flatMap { face(normal: $0, up: $1, size: 1, lift: 1 + explode * 0.6, explode: explode * 0.35, color: $2) }
    }

    /// 一個正方形的面：兩個三角形。explode 讓它們沿對角線分開。
    private static func face(normal: SIMD3<Float>, up: SIMD3<Float>, size: Float, lift: Float, explode: Float,
                             color: SIMD3<Float>) -> [SolidVertex] {
        let right = cross(up, normal)
        func corner(_ a: Float, _ b: Float, _ push: Float) -> SolidVertex {
            let p = right * (a * size + push) + up * (b * size + push) + normal * lift
            return SolidVertex(p.x, p.y, p.z, color: color)
        }
        return [corner(-1, 1, explode), corner(1, -1, explode), corner(1, 1, explode),
                corner(-1, 1, -explode), corner(-1, -1, -explode), corner(1, -1, -explode)]
    }
}
