import CoreVideo
import Foundation
import Metal
import simd

// 下面三個結構的排列要和 Shaders.swift 裡的同名結構一樣。
struct QuadUniforms {
    var transform = matrix_identity_float4x4
    var crop = SIMD4<Float>(0, 0, 1, 1)
}

struct SolidVertex {
    var position: SIMD4<Float>
    var color: SIMD4<Float>

    init(_ x: Float, _ y: Float, _ z: Float = 0, color: SIMD3<Float>) {
        position = SIMD4(x, y, z, 1)
        self.color = SIMD4(color, 1)
    }
}

struct SolidUniforms {
    var transform = matrix_identity_float4x4
    var edgeWidth: Float = 0
}

/// 一張相機畫面或影片畫面，同時可以被顯示晶片讀寫。
struct Picture: @unchecked Sendable {
    let buffer: CVPixelBuffer
    let texture: MTLTexture
    /// 用完畫面之前不能放掉它，否則貼圖的記憶體會被回收。
    fileprivate let backing: CVMetalTexture

    var aspect: Float { Float(texture.width) / Float(texture.height) }
}

/// 和顯示晶片溝通的共用工具。相當於原版 gles 資料夾裡的 EglCore、FullFrameRect 等類別。
final class Gfx {
    static let pixelFormat = MTLPixelFormat.bgra8Unorm
    static let shared = Gfx()

    let device: MTLDevice
    let queue: MTLCommandQueue
    private let copyPipeline: MTLRenderPipelineState
    private let filterPipeline: MTLRenderPipelineState
    private let solidPipeline: MTLRenderPipelineState
    private let solidDepthPipeline: MTLRenderPipelineState
    private let depthState: MTLDepthStencilState
    private let textureCache: CVMetalTextureCache

    private init?() {
        guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue() else { return nil }
        self.device = device
        self.queue = queue
        do {
            let library = try device.makeLibrary(source: shaderSource, options: nil)
            func pipeline(_ vertex: String, _ fragment: String, depth: Bool = false) throws -> MTLRenderPipelineState {
                let descriptor = MTLRenderPipelineDescriptor()
                descriptor.vertexFunction = library.makeFunction(name: vertex)
                descriptor.fragmentFunction = library.makeFunction(name: fragment)
                descriptor.colorAttachments[0].pixelFormat = Gfx.pixelFormat
                if depth { descriptor.depthAttachmentPixelFormat = .depth32Float }
                return try device.makeRenderPipelineState(descriptor: descriptor)
            }
            copyPipeline = try pipeline("quadVertex", "copyFragment")
            filterPipeline = try pipeline("quadVertex", "filterFragment")
            solidPipeline = try pipeline("solidVertex", "solidFragment")
            solidDepthPipeline = try pipeline("solidVertex", "solidFragment", depth: true)
        } catch {
            fatalError("shader 編譯失敗：\(error)")   // 程式寫錯才會發生
        }
        let depth = MTLDepthStencilDescriptor()
        depth.depthCompareFunction = .less
        depth.isDepthWriteEnabled = true
        var cache: CVMetalTextureCache?
        CVMetalTextureCacheCreate(nil, nil, device, nil, &cache)
        guard let depthState = device.makeDepthStencilState(descriptor: depth), let cache else { return nil }
        self.depthState = depthState
        textureCache = cache
    }

    // MARK: 畫面

    /// 讓顯示晶片直接使用這塊記憶體，不必複製。
    func picture(from buffer: CVPixelBuffer) -> Picture? {
        var backing: CVMetalTexture?
        CVMetalTextureCacheCreateTextureFromImage(nil, textureCache, buffer, nil, Gfx.pixelFormat,
                                                  CVPixelBufferGetWidth(buffer), CVPixelBufferGetHeight(buffer), 0, &backing)
        guard let backing, let texture = CVMetalTextureGetTexture(backing) else { return nil }
        return Picture(buffer: buffer, texture: texture, backing: backing)
    }

    /// 畫到看不見的畫布上，等晶片畫完才回傳。
    func render(into pool: PicturePool, draw: (MTLRenderCommandEncoder) -> Void) -> Picture? {
        guard let target = pool.next().flatMap(picture(from:)), let commands = queue.makeCommandBuffer() else { return nil }
        let pass = MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture = target.texture
        pass.colorAttachments[0].loadAction = .clear
        pass.colorAttachments[0].storeAction = .store
        pass.colorAttachments[0].clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 1)
        guard let encoder = commands.makeRenderCommandEncoder(descriptor: pass) else { return nil }
        draw(encoder)
        encoder.endEncoding()
        commands.commit()
        commands.waitUntilCompleted()
        return commands.status == .completed ? target : nil
    }

    // MARK: 畫東西

    func draw(_ picture: Picture, with uniforms: QuadUniforms = QuadUniforms(), on encoder: MTLRenderCommandEncoder) {
        encoder.setRenderPipelineState(copyPipeline)
        drawQuad(picture, uniforms, on: encoder)
    }

    func draw(_ picture: Picture, filter: Filter, split: Float, on encoder: MTLRenderCommandEncoder) {
        encoder.setRenderPipelineState(filterPipeline)
        var settings = SIMD4<Float>(filter.spread, filter.offset, split, filter == .gray ? 1 : 0)
        encoder.setFragmentBytes(&settings, length: MemoryLayout.stride(ofValue: settings), index: 0)
        let weights = filter.weights
        encoder.setFragmentBytes(weights, length: MemoryLayout<Float>.stride * weights.count, index: 1)
        drawQuad(picture, QuadUniforms(), on: encoder)
    }

    private func drawQuad(_ picture: Picture, _ uniforms: QuadUniforms, on encoder: MTLRenderCommandEncoder) {
        var uniforms = uniforms
        encoder.setVertexBytes(&uniforms, length: MemoryLayout<QuadUniforms>.stride, index: 0)
        encoder.setFragmentTexture(picture.texture, index: 0)
        encoder.drawPrimitives(type: .triangleStrip, vertexStart: 0, vertexCount: 4)
    }

    /// 每三個頂點畫一個三角形。
    func drawTriangles(_ vertices: [SolidVertex], _ uniforms: SolidUniforms = SolidUniforms(),
                       depth: Bool = false, on encoder: MTLRenderCommandEncoder) {
        guard !vertices.isEmpty,
              let buffer = device.makeBuffer(bytes: vertices, length: MemoryLayout<SolidVertex>.stride * vertices.count)
        else { return }
        var uniforms = uniforms
        encoder.setRenderPipelineState(depth ? solidDepthPipeline : solidPipeline)
        if depth { encoder.setDepthStencilState(depthState) }
        encoder.setVertexBuffer(buffer, offset: 0, index: 0)
        encoder.setVertexBytes(&uniforms, length: MemoryLayout<SolidUniforms>.stride, index: 1)
        encoder.setFragmentBytes(&uniforms, length: MemoryLayout<SolidUniforms>.stride, index: 1)
        encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: vertices.count)
    }
}

/// 重複使用的畫布，避免每一格都要新的記憶體。
final class PicturePool {
    let width: Int
    let height: Int
    private var pool: CVPixelBufferPool?

    init(width: Int, height: Int) {
        self.width = width
        self.height = height
        let attributes: [CFString: Any] = [
            kCVPixelBufferPixelFormatTypeKey: kCVPixelFormatType_32BGRA,
            kCVPixelBufferWidthKey: width,
            kCVPixelBufferHeightKey: height,
            kCVPixelBufferMetalCompatibilityKey: true,
            kCVPixelBufferCGBitmapContextCompatibilityKey: true,
            kCVPixelBufferIOSurfacePropertiesKey: [CFString: Any](),
        ]
        CVPixelBufferPoolCreate(nil, nil, attributes as CFDictionary, &pool)
    }

    func next() -> CVPixelBuffer? {
        guard let pool else { return nil }
        var buffer: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &buffer)
        return buffer
    }
}

enum Filter: String, CaseIterable, Identifiable {
    case none = "原色", gray = "黑白", blur = "模糊", sharpen = "銳利", edges = "邊緣", emboss = "浮雕"
    var id: Self { self }

    /// 自己（中間）和周圍 8 個點各乘多少。數字和原版相同。
    var weights: [Float] {
        switch self {
        case .none, .gray: [0, 0, 0, 0, 1, 0, 0, 0, 0]
        case .blur: [1, 2, 1, 2, 4, 2, 1, 2, 1].map { $0 / 16 }
        case .sharpen: [0, -1, 0, -1, 5, -1, 0, -1, 0]
        case .edges: [-1, -1, -1, -1, 8, -1, -1, -1, -1]
        case .emboss: [2, 0, 0, 0, -1, 0, 0, 0, -1]
        }
    }

    var offset: Float { self == .emboss ? 0.5 : 0 }
    /// 模糊的點隔遠一點，在高解析度的畫面上才看得出來。
    var spread: Float { self == .blur ? 4 : 1 }
}

extension simd_float4x4 {
    static func translation(_ x: Float, _ y: Float, _ z: Float = 0) -> Self {
        var m = matrix_identity_float4x4
        m.columns.3 = SIMD4(x, y, z, 1)
        return m
    }

    static func scale(_ x: Float, _ y: Float, _ z: Float = 1) -> Self {
        Self(diagonal: SIMD4(x, y, z, 1))
    }

    static func rotation(_ angle: Float, axis: SIMD3<Float>) -> Self {
        Self(simd_quatf(angle: angle, axis: axis))
    }

    /// 近的東西大、遠的東西小。
    static func perspective(fieldOfView: Float, aspect: Float, near: Float, far: Float) -> Self {
        let y = 1 / tan(fieldOfView / 2)
        return Self(columns: (SIMD4(y / aspect, 0, 0, 0),
                              SIMD4(0, y, 0, 0),
                              SIMD4(0, 0, far / (near - far), -1),
                              SIMD4(0, 0, near * far / (near - far), 0)))
    }

    /// 保持比例，把內容完整放進畫面。
    static func fit(_ content: Float, in view: Float) -> Self {
        content > view ? .scale(1, view / content) : .scale(content / view, 1)
    }
}
