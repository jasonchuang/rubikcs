/// 顯示晶片執行的小程式（shader）。
/// 和原版 Grafika 一樣直接寫成文字，App 打開時才編譯，所以 Xcode 不必另外下載 Metal 工具。
let shaderSource = """
#include <metal_stdlib>
using namespace metal;

// ---------- 貼圖：把一張圖貼到長方形上 ----------

struct QuadUniforms {
    float4x4 transform;   // 把長方形移動、旋轉、縮放
    float4 crop;          // 要拿圖的哪一塊：x, y, 寬, 高（0 到 1）
};
struct QuadOut {
    float4 position [[position]];
    float2 uv;
};

// 每個頂點執行一次。四個角由編號 0 到 3 算出來。
vertex QuadOut quadVertex(uint id [[vertex_id]], constant QuadUniforms &u [[buffer(0)]]) {
    float2 corner = float2(id & 1, id >> 1);
    QuadOut out;
    out.position = u.transform * float4(corner * 2 - 1, 0, 1);
    out.uv = u.crop.xy + float2(corner.x, 1 - corner.y) * u.crop.zw;
    return out;
}

constexpr sampler smooth(address::clamp_to_edge, filter::linear);

// 每個像素執行一次：原封不動拿圖上的顏色。
fragment float4 copyFragment(QuadOut in [[stage_in]], texture2d<float> image [[texture(0)]]) {
    return float4(image.sample(smooth, in.uv).rgb, 1);
}

struct FilterUniforms {
    float spread;      // 周圍的點隔多遠
    float offset;      // 最後加上的亮度
    float split;       // 這條線左邊顯示原圖（0 表示整張都套濾鏡）
    float gray;        // 1 表示變成黑白
};

// 每個像素執行一次：自己和周圍 8 個點，各乘上 weights 裡的數字再加起來。
fragment float4 filterFragment(QuadOut in [[stage_in]],
                               texture2d<float> image [[texture(0)]],
                               constant FilterUniforms &u [[buffer(0)]],
                               constant float *weights [[buffer(1)]]) {
    float3 original = image.sample(smooth, in.uv).rgb;
    if (in.uv.x < u.split) { return float4(original, 1); }
    float2 texel = u.spread / float2(image.get_width(), image.get_height());
    float3 sum = float3(u.offset);
    for (int i = 0; i < 9; i++) {
        float2 step = float2(i % 3 - 1, i / 3 - 1) * texel;
        sum += image.sample(smooth, in.uv + step).rgb * weights[i];
    }
    if (u.gray > 0.5) { sum = float3(dot(sum, float3(0.30, 0.59, 0.11))); }
    return float4(saturate(sum), 1);
}

// ---------- 純色三角形 ----------

struct SolidVertex {
    float4 position;
    float4 color;
};
struct SolidUniforms {
    float4x4 transform;
    float edgeWidth;      // 0 表示不畫邊線
};
struct SolidOut {
    float4 position [[position]];
    float4 color;
    float3 corner;        // 離三個角各多近，用來找出邊線
};

vertex SolidOut solidVertex(uint id [[vertex_id]],
                            constant SolidVertex *vertices [[buffer(0)]],
                            constant SolidUniforms &u [[buffer(1)]]) {
    SolidOut out;
    out.position = u.transform * vertices[id].position;
    out.color = vertices[id].color;
    out.corner = float3(id % 3 == 0, id % 3 == 1, id % 3 == 2);
    return out;
}

fragment float4 solidFragment(SolidOut in [[stage_in]], constant SolidUniforms &u [[buffer(1)]]) {
    if (u.edgeWidth <= 0) { return in.color; }
    float3 distance = in.corner / fwidth(in.corner);
    float nearest = min(distance.x, min(distance.y, distance.z));
    float line = 1 - smoothstep(u.edgeWidth - 1, u.edgeWidth, nearest);
    return mix(in.color, float4(1), line);
}
"""
