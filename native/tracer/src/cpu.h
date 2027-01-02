// What the words of Apple's dialect mean on a processor, and rays found with Intel's Embree. cpu.rs puts the program after this.
#include <embree4/rtcore.h>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <limits>
#include <type_traits>
#include <atomic>
#include <thread>
#include <vector>
/// f of every number below n, on all there is of the processor
template <class F> static void each(unsigned n, F f) {
  std::atomic<unsigned> next{0};
  std::vector<std::thread> all;
  for (unsigned i = std::thread::hardware_concurrency(); i--;)
    all.emplace_back([&] { for (unsigned a; (a = next.fetch_add(16)) < n;) for (unsigned k = a; k < n && k < a + 16; k++) f(k); });
  for (auto& t : all) t.join();
}
typedef unsigned int uint;
typedef unsigned short ushort;
#define thread
#define device
#define constant const
#define kernel static
#define IN inline __attribute__((always_inline))
namespace metal {
using ::uint;
#define KIND(T, N) typedef T N##2 __attribute__((ext_vector_type(2))); typedef T N##3 __attribute__((ext_vector_type(3))); typedef T N##4 __attribute__((ext_vector_type(4)));
KIND(float, float) KIND(int, int) KIND(uint, uint)
typedef int2 bool2; typedef int3 bool3; typedef int4 bool4;
template <class V> struct About { typedef V one; static constexpr int n = 1; };
#define ABOUT(T, N) template <> struct About<N##2> { typedef T one; static constexpr int n = 2; }; template <> struct About<N##3> { typedef T one; static constexpr int n = 3; }; template <> struct About<N##4> { typedef T one; static constexpr int n = 4; };
ABOUT(float, float) ABOUT(int, int) ABOUT(uint, uint)
template <class T, int n> struct Of; 
#define OF(T, N) template <> struct Of<T, 2> { typedef N##2 t; }; template <> struct Of<T, 3> { typedef N##3 t; }; template <> struct Of<T, 4> { typedef N##4 t; };
OF(float, float) OF(int, int) OF(uint, uint)
template <> struct Of<float, 1> { typedef float t; }; template <> struct Of<int, 1> { typedef int t; }; template <> struct Of<uint, 1> { typedef uint t; };
struct packed_float3 {
  float x, y, z;
  packed_float3() = default;
  IN packed_float3(float3 v) : x(v.x), y(v.y), z(v.z) {}
  IN operator float3() const { return float3{x, y, z}; }
  IN float& operator[](int i) { return (&x)[i]; }
  IN float operator[](int i) const { return (&x)[i]; }
};
struct packed_uint3 {
  uint x, y, z;
  packed_uint3() = default;
  IN packed_uint3(uint3 v) : x(v.x), y(v.y), z(v.z) {}
  IN operator uint3() const { return uint3{x, y, z}; }
  IN uint& operator[](int i) { return (&x)[i]; }
  IN uint operator[](int i) const { return (&x)[i]; }
};
IN float3 operator*(packed_float3 a, float b) { return float3(a) * b; }
IN float3 operator*(float b, packed_float3 a) { return float3(a) * b; }
IN float3 operator/(packed_float3 a, float b) { return float3(a) / b; }
IN float3 operator-(packed_float3 a) { return -float3(a); }
template <> struct About<packed_float3> { typedef float one; static constexpr int n = 3; };
template <> struct About<packed_uint3> { typedef uint one; static constexpr int n = 3; };

template <class To, class V> IN To cast_to(V v) {
  if constexpr (About<To>::n == 1) return static_cast<To>(v);
  else return __builtin_convertvector(v, To);
}
template <class To, class V> IN To bits_as(V v) { To t; static_assert(sizeof t == sizeof v); memcpy(&t, &v, sizeof t); return t; }
/// a vector from its parts
template <class To, class... P> IN To from(P... p) {
  typedef typename About<To>::one one;
  constexpr int n = About<To>::n;
  if constexpr (sizeof...(P) == 1) {
    const auto v = (p, ...);
    typedef std::remove_const_t<decltype(v)> V;
    if constexpr (About<V>::n == 1) return To(one(v));
    else if constexpr (std::is_same_v<V, packed_float3>) return float3(v);
    else if constexpr (std::is_same_v<V, packed_uint3>) return uint3(v);
    else return __builtin_convertvector(v, To);
  } else {
    To t{};
    int i = 0;
    auto put = [&](auto v) __attribute__((always_inline)) {
      typedef decltype(v) V;
      if constexpr (About<V>::n == 1) t[i++] = one(v);
      else if constexpr (std::is_same_v<V, packed_float3>) { t[i++] = v.x; t[i++] = v.y; t[i++] = v.z; }
      else for (int k = 0; k < About<V>::n; k++) t[i++] = one(v[k]);
    };
    (put(p), ...);
    return t;
  }
}

#define EACH(f, g) template <class V> IN V f(V v) { return g(v); }
EACH(abs, __builtin_elementwise_abs) EACH(floor, __builtin_elementwise_floor) EACH(sqrt, __builtin_elementwise_sqrt) EACH(sin, __builtin_elementwise_sin) EACH(cos, __builtin_elementwise_cos)
EACH(exp, __builtin_elementwise_exp) EACH(log, __builtin_elementwise_log) EACH(ceil, __builtin_elementwise_ceil) EACH(trunc, __builtin_elementwise_trunc) EACH(log2, __builtin_elementwise_log2) EACH(exp2, __builtin_elementwise_exp2)
template <class V> IN V max(V a, V b) { return __builtin_elementwise_max(a, b); }
template <class V> IN V min(V a, V b) { return __builtin_elementwise_min(a, b); }
template <class V> IN V pow(V a, V b) { return __builtin_elementwise_pow(a, b); }
template <class V> IN V clamp(V v, V lo, V hi) { return min(max(v, lo), hi); }
template <class V, class = std::enable_if_t<(About<V>::n > 1)>> IN V clamp(V v, float lo, float hi) { return min(max(v, V(lo)), V(hi)); }
template <class V> IN V saturate(V v) { return clamp(v, V(0.f), V(1.f)); }
template <class V> IN V fract(V v) { return v - floor(v); }
template <class V> IN V rsqrt(V v) { return 1.f / sqrt(v); }
template <class V, class K> IN V mix(V a, V b, K k) { return a * (1.f - k) + b * k; }
template <class V> IN V smoothstep(V a, V b, V v) { V t = saturate((v - a) / (b - a)); return t * t * (3.f - 2.f * t); }
IN float sign(float v) { return v > 0.f ? 1.f : v < 0.f ? -1.f : 0.f; }
template <class V> IN V sign(V v) { V o; for (int i = 0; i < About<V>::n; i++) o[i] = sign(v[i]); return o; }
IN float tan(float v) { return ::tanf(v); }
IN float acos(float v) { return ::acosf(v); }
IN float asin(float v) { return ::asinf(v); }
IN float atan2(float a, float b) { return ::atan2f(a, b); }
template <class V> IN V select(V a, V b, bool c) { return c ? b : a; }
template <class V, class C> IN V select(V a, V b, C c) { if constexpr (About<V>::n == 1) return c ? b : a; else { V o; for (int i = 0; i < About<V>::n; i++) o[i] = c[i] ? b[i] : a[i]; return o; } }
IN float3 select(packed_float3 a, float3 b, bool3 c) { return select(float3(a), b, c); }
IN bool any(bool2 v) { return v.x || v.y; } IN bool any(bool3 v) { return v.x || v.y || v.z; } IN bool any(bool4 v) { return v.x || v.y || v.z || v.w; }
IN bool all(bool2 v) { return v.x && v.y; } IN bool all(bool3 v) { return v.x && v.y && v.z; } IN bool all(bool4 v) { return v.x && v.y && v.z && v.w; }
IN float dot(float2 a, float2 b) { a *= b; return a.x + a.y; }
IN float dot(float3 a, float3 b) { a *= b; return a.x + a.y + a.z; }
IN float dot(float4 a, float4 b) { a *= b; return a.x + a.y + a.z + a.w; }
IN float3 cross(float3 a, float3 b) { return a.yzx * b.zxy - a.zxy * b.yzx; }
template <class V> IN float length(V v) { return __builtin_sqrtf(dot(v, v)); }
template <class V> IN float distance(V a, V b) { return length(a - b); }
template <class V> IN V normalize(V v) { return v * (1.f / length(v)); }
template <class V> IN V reflect(V i, V n) { return i - 2.f * dot(n, i) * n; }
template <class V> IN V refract(V i, V n, float e) { float d = dot(n, i), k = 1.f - e * e * (1.f - d * d); return k < 0.f ? V(0.f) : e * i - (e * d + __builtin_sqrtf(k)) * n; }

template <class V, int n> struct Matrix {
  V c[n];
  Matrix() = default;
  template <class... P, class = std::enable_if_t<sizeof...(P) == n - 1>> IN explicit Matrix(V a, P... p) : c{a, p...} {}
  IN V& operator[](int i) { return c[i]; }
  IN V operator[](int i) const { return c[i]; }
};
typedef Matrix<float2, 2> float2x2; typedef Matrix<float3, 3> float3x3; typedef Matrix<float4, 4> float4x4;
IN float3 operator*(const float3x3& m, float3 v) { return m.c[0] * v.x + m.c[1] * v.y + m.c[2] * v.z; }
IN float4 operator*(const float4x4& m, float4 v) { return m.c[0] * v.x + m.c[1] * v.y + m.c[2] * v.z + m.c[3] * v.w; }
IN float2 operator*(const float2x2& m, float2 v) { return m.c[0] * v.x + m.c[1] * v.y; }
IN float3 operator*(float3 v, const float3x3& m) { return float3{dot(v, m.c[0]), dot(v, m.c[1]), dot(v, m.c[2])}; }
IN float4 operator*(float4 v, const float4x4& m) { return float4{dot(v, m.c[0]), dot(v, m.c[1]), dot(v, m.c[2]), dot(v, m.c[3])}; }
template <class V, int n> IN Matrix<V, n> operator*(const Matrix<V, n>& a, const Matrix<V, n>& b) { Matrix<V, n> o; for (int i = 0; i < n; i++) o.c[i] = a * b.c[i]; return o; }
template <class V, int n> IN Matrix<V, n> operator*(float a, Matrix<V, n> b) { for (int i = 0; i < n; i++) b.c[i] *= a; return b; }
template <class V, int n> IN Matrix<V, n> operator*(Matrix<V, n> b, float a) { return a * b; }
template <class V, int n> IN Matrix<V, n> transpose(const Matrix<V, n>& a) { Matrix<V, n> o; for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) o.c[i][j] = a.c[j][i]; return o; }

IN float half_of(uint v) { return __builtin_ia32_vcvtph2ps((__attribute__((vector_size(16))) short){short(v)})[0]; }
IN float2 unpack_snorm2x16_to_float(uint v) { return max(float2{float(short(v)), float(short(v >> 16))} / 32767.f, float2(-1.f)); }
IN float2 unpack_half2(uint v) { return float2{half_of(v & 65535u), half_of(v >> 16)}; }
IN uint pack_half2(float2 v) {
  auto h = __builtin_ia32_vcvtps2ph((__attribute__((vector_size(16))) float){v.x, v.y, 0, 0}, 4);
  return uint(ushort(h[0])) | uint(ushort(h[1])) << 16;
}

struct half2 {
  uint both;
  half2() = default;
  IN explicit half2(float2 v) : both(pack_half2(v)) {}
  IN operator float2() const { return unpack_half2(both); }
};

// ---- pictures
enum class access { sample, read, write, read_write };
enum Kind : uint { RGBA8, RGBA8S, RGBA32F, RGBA32U, RG32U, RGBA16F, R32F, R32U, R16F, R8, RG16F, RG32F };
struct Sheet { uint8_t* at; uint w, h, d, kind; };
struct sampler { uint linear, wrap[3]; };
struct level { float l; IN explicit level(float v) : l(v) {} };
IN float from_srgb(uint8_t v) { const float c = v / 255.f; return c <= .04045f ? c / 12.92f : __builtin_powf((c + .055f) / 1.055f, 2.4f); }
/// the same for a colour that is some whole number out of 255 already
struct Light { float of[256]; Light() { for (int i = 0; i < 256; i++) of[i] = from_srgb(uint8_t(i)); } };
static const Light LIGHT;
IN float3 as_light(float3 c) { const int3 i = __builtin_convertvector(c * 255.f + .5f, int3); return float3{LIGHT.of[i.x & 255], LIGHT.of[i.y & 255], LIGHT.of[i.z & 255]}; }
template <class T> struct Picture : Sheet {
  typedef typename Of<T, 4>::t Four;
  IN Four get(uint x, uint y, uint z) const {
    if (x >= w || y >= h || z >= d) return Four(T(0));
    const size_t i = (size_t(z) * h + y) * w + x;
    if constexpr (std::is_same_v<T, float>) {
      const float* f = (const float*)at; const ushort* q = (const ushort*)at;
      switch (kind) {
        case RGBA8: { uint v; memcpy(&v, at + i * 4, 4); return __builtin_convertvector((uint4{v, v >> 8, v >> 16, v >> 24} & 255u), float4) * (1.f / 255.f); }
        case RGBA8S: return float4{from_srgb(at[i * 4]), from_srgb(at[i * 4 + 1]), from_srgb(at[i * 4 + 2]), at[i * 4 + 3] / 255.f};
        case RGBA32F: { float4 v; memcpy(&v, f + i * 4, 16); return v; }
        case RG32F: return float4{f[i * 2], f[i * 2 + 1], 0, 1};
        case R32F: return float4{f[i], 0, 0, 1};
        case RGBA16F: return float4{half_of(q[i * 4]), half_of(q[i * 4 + 1]), half_of(q[i * 4 + 2]), half_of(q[i * 4 + 3])};
        case RG16F: return float4{half_of(q[i * 2]), half_of(q[i * 2 + 1]), 0, 1};
        case R16F: return float4{half_of(q[i]), 0, 0, 1};
        default: return float4{at[i] / 255.f, 0, 0, 1};
      }
    } else {
      const uint* u = (const uint*)at;
      switch (kind) {
        case RGBA32U: { uint4 v; memcpy(&v, u + i * 4, 16); return v; }
        case RG32U: return uint4{u[i * 2], u[i * 2 + 1], 0, 1};
        default: return uint4{u[i], 0, 0, 1};
      }
    }
  }
  IN void put(uint x, uint y, uint z, Four v) const { // only the picture's own sheets are written, and they have one number a dot
    if (x < w && y < h && z < d) ((T*)at)[(size_t(z) * h + y) * w + x] = v.x;
  }
  static IN int turn(int i, int n, uint how) {
    if (how == 0) return i < 0 ? 0 : i >= n ? n - 1 : i;
    if (how == 1) return ((i % n) + n) % n;
    i = ((i % (2 * n)) + 2 * n) % (2 * n);
    return i < n ? i : 2 * n - 1 - i;
  }
  IN Four flat(const sampler& s, float2 u, uint z) const {
    const float x = u.x * w, y = u.y * h;
    if (!s.linear) return get(turn(int(floor(x)), w, s.wrap[0]), turn(int(floor(y)), h, s.wrap[1]), z);
    const float a = floor(x - .5f), b = floor(y - .5f), f = x - .5f - a, g = y - .5f - b;
    const int x0 = turn(int(a), w, s.wrap[0]), x1 = turn(int(a) + 1, w, s.wrap[0]), y0 = turn(int(b), h, s.wrap[1]), y1 = turn(int(b) + 1, h, s.wrap[1]);
    return mix(mix(get(x0, y0, z), get(x1, y0, z), f), mix(get(x0, y1, z), get(x1, y1, z), f), g);
  }
  IN uint get_width(uint = 0) const { return w; }
  IN uint get_height(uint = 0) const { return h; }
  IN uint get_depth(uint = 0) const { return d; }
  IN uint get_array_size() const { return d; }
};
template <class T, access how = access::sample> struct texture2d : Picture<T> {
  typedef typename Picture<T>::Four Four;
  IN Four read(uint2 p, uint = 0) const { return this->get(p.x, p.y, 0); }
  IN void write(Four v, uint2 p) const { this->put(p.x, p.y, 0, v); }
  IN Four sample(const sampler& s, float2 u, level = level(0)) const { return this->flat(s, u, 0); }
};
template <class T, access how = access::sample> struct texture2d_array : Picture<T> {
  typedef typename Picture<T>::Four Four;
  IN Four read(uint2 p, uint z, uint = 0) const { return this->get(p.x, p.y, z); }
  IN void write(Four v, uint2 p, uint z) const { this->put(p.x, p.y, z, v); }
  IN Four sample(const sampler& s, float2 u, uint z, level = level(0)) const { return this->flat(s, u, z); }
};
template <class T, access how = access::sample> struct texture3d : Picture<T> {
  typedef typename Picture<T>::Four Four;
  IN Four read(uint3 p, uint = 0) const { return this->get(p.x, p.y, p.z); }
  IN Four sample(const sampler& s, float3 u, level = level(0)) const {
    const float z = u.z * this->d - .5f, a = floor(z);
    const int z0 = Picture<T>::turn(int(a), this->d, s.wrap[2]), z1 = Picture<T>::turn(int(a) + 1, this->d, s.wrap[2]);
    return mix(this->flat(s, u.xy, z0), this->flat(s, u.xy, z1), z - a);
  }
};
} // namespace metal
using metal::half2;
using metal::float2;

// ---- rays
#ifndef QUALITY
#define QUALITY RTC_BUILD_QUALITY_MEDIUM
#endif
struct World {
  void* slot[64]; // what the program reads and writes, by its number there
  RTCDevice rt;
  RTCScene top;
  RTCScene* shapes;
  RTCGeometry* things;
  RTCGeometry all;
  uint* shape;
  const uint* which; // the number in the program of each thing in `top`
  const uint8_t* solid; // nothing to ask when a ray meets it
  uint count;
  uint kinds; // how many shapes
  uint flat; // the one thing in `top` that is not a thing: all the small shapes that stand still, in one tree
};
/// the one this pixel is traced in: the street at one moment or another
static thread_local __attribute__((tls_model("initial-exec"))) World* world;
static IN uint met(uint inst, uint geom) { return inst == world->flat ? geom : inst; }
template <class Met, class F> struct Asked { RTCRayQueryContext q; Met* c; F* f; };
template <class Met, class F> static void ask(const RTCFilterFunctionNArguments* a) {
  auto* q = (Asked<Met, F>*)a->context;
  const RTCHit* h = (const RTCHit*)a->hit;
  const uint n = met(h->instID[0], h->geomID);
  if (world->solid[n]) return;
  Met& c = *q->c;
  c.id = world->which[n];
  c.face = h->primID;
  c.barycentrics = metal::float2{h->u, h->v};
  c.take = 0;
  (*q->f)();
  if (!c.take) a->valid[0] = 0;
}
template <class Met, class F> IN void walk(Met& c, F f) {
  Asked<Met, F> q;
  rtcInitRayQueryContext(&q.q);
  q.c = &c;
  q.f = &f;
  const metal::float3 way = c.way;
  // not the very surface it starts from, which rounding puts a hair above or below. What a ray carries on to after it went
  // through something may be less than a millimetre on: dirt lies that close to the footpath
  const metal::float3 far = metal::abs(metal::float3(c.at));
  const float near = (c.flags & 2 ? .1f : 1.f) * (1e-4f + 2e-6f * metal::max(far.x, metal::max(far.y, far.z)));
  RTCRay ray = {c.at.x, c.at.y, c.at.z, near, way.x, way.y, way.z, 0.f, c.most, ~0u, 0, 0};
  c.hit = 0;
  if (c.flags & 1) {
    RTCOccludedArguments a;
    rtcInitOccludedArguments(&a);
    a.context = &q.q;
    a.filter = (RTCFilterFunctionN)ask<Met, F>;
    rtcOccluded1(world->top, &ray, &a);
    c.hit = ray.tfar < 0.f;
  } else {
    RTCIntersectArguments a;
    rtcInitIntersectArguments(&a);
    a.context = &q.q;
    a.filter = (RTCFilterFunctionN)ask<Met, F>;
    RTCRayHit h;
    h.ray = ray;
    h.hit.geomID = h.hit.instID[0] = RTC_INVALID_GEOMETRY_ID;
    rtcIntersect1(world->top, &h, &a);
    if (h.hit.geomID != RTC_INVALID_GEOMETRY_ID) {
      c.hit = 1;
      c.id = world->which[met(h.hit.instID[0], h.hit.geomID)];
      c.face = h.hit.primID;
      c.barycentrics = metal::float2{h.hit.u, h.hit.v};
      c.most = h.ray.tfar;
    }
  }
}

/// what the samples of a pixel have shown so far: how much they differ says where more are wanted
struct Seen {
  float n, mean[7], kind;
  IN void add(const metal::float4* q) {
    const float a[7] = {q[0].x, q[0].y, q[0].z, q[0].w, q[1].x * .5f, q[1].y * .5f, q[1].z * .5f};
    for (int i = 0; i < 7; i++) {
      const float d = a[i] - mean[i];
      mean[i] += d / (n + 1.f);
      kind += d * (a[i] - mean[i]);
    }
  }
};

/// where a thing stands. One that has no size is not there: Embree would have every ray meet it
static bool sized(const float* m) {
  const metal::float3 a{m[0], m[4], m[8]}, b{m[1], m[5], m[9]}, c{m[2], m[6], m[10]};
  return metal::dot(metal::cross(a, b), c) != 0.f;
}
static void stand(RTCGeometry g, const float* m) {
  if (!sized(m)) rtcDisableGeometry(g);
  else {
    rtcEnableGeometry(g);
    rtcSetGeometryTransform(g, 0, RTC_FORMAT_FLOAT3X4_ROW_MAJOR, m);
  }
  rtcCommitGeometry(g);
}

extern "C" {
/// shapes: first index, first number of its corners, triangles. things: which shape, its number, 12 numbers for where it stands.
/// alone: it moves, or its shape is large and many share it, so it is not put in the one tree with the rest
World* street_open(const uint* geometry, const uint* shapes, uint n, const uint* things, const float* stands, const uint8_t* solid, const uint8_t* alone, uint m) {
  World* w = new World{};
  w->rt = rtcNewDevice("hugepages=1");
  w->shapes = new RTCScene[n]{};
  w->things = new RTCGeometry[m]{};
  w->shape = new uint[m];
  uint* which = new uint[m];
  uint8_t* plain = new uint8_t[m];
  std::vector<uint8_t> asks(n), used(n);
  for (uint i = 0; i < m; i++) {
    const uint s = w->shape[i] = things[i * 2];
    which[i] = things[i * 2 + 1];
    plain[i] = solid[i];
    if (alone[i]) used[s] = 1, asks[s] |= !solid[i];
  }
  std::vector<uint> corners(n);
  each(n, [&](uint i) {
    const uint *s = shapes + i * 3, *ix = geometry + s[0];
    uint top = 0;
    for (uint k = 0; k < s[2] * 3; k++) top = ix[k] > top ? ix[k] : top;
    corners[i] = top + 1;
  });
  const auto order = [&](RTCGeometry g, const uint* s) { rtcSetSharedGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, geometry, size_t(s[0]) * 4, 12, s[2]); };
  for (uint i = 0; i < n; i++) {
    if (!used[i]) continue;
    const uint* s = shapes + i * 3;
    RTCGeometry g = rtcNewGeometry(w->rt, RTC_GEOMETRY_TYPE_TRIANGLE);
    rtcSetSharedGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, geometry, size_t(s[1]) * 4, 36, corners[i]);
    order(g, s);
    rtcSetGeometryEnableFilterFunctionFromArguments(g, asks[i]);
    rtcCommitGeometry(g);
    w->shapes[i] = rtcNewScene(w->rt);
    rtcSetSceneBuildQuality(w->shapes[i], QUALITY);
    rtcAttachGeometry(w->shapes[i], g);
    rtcReleaseGeometry(g);
    rtcCommitScene(w->shapes[i]);
  }
  RTCScene flat = rtcNewScene(w->rt);
  rtcSetSceneBuildQuality(flat, QUALITY);
  each(m, [&](uint i) {
    const float* t = stands + i * 12;
    if (alone[i] || !sized(t)) return;
    const uint* s = shapes + w->shape[i] * 3;
    RTCGeometry g = rtcNewGeometry(w->rt, RTC_GEOMETRY_TYPE_TRIANGLE);
    float* to = (float*)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, 12, corners[w->shape[i]]);
    const float* p = (const float*)geometry + s[1];
    for (uint k = 0; k < corners[w->shape[i]]; k++, p += 9, to += 3)
      for (uint r = 0; r < 3; r++) to[r] = t[r * 4] * p[0] + t[r * 4 + 1] * p[1] + t[r * 4 + 2] * p[2] + t[r * 4 + 3];
    order(g, s);
    rtcSetGeometryEnableFilterFunctionFromArguments(g, !solid[i]);
    rtcCommitGeometry(g);
    rtcAttachGeometryByID(flat, g, i);
    rtcReleaseGeometry(g);
  });
  rtcCommitScene(flat);
  w->top = rtcNewScene(w->rt);
  rtcSetSceneBuildQuality(w->top, RTC_BUILD_QUALITY_HIGH);
  for (uint i = 0; i < m; i++) {
    if (!alone[i]) continue;
    RTCGeometry g = w->things[i] = rtcNewGeometry(w->rt, RTC_GEOMETRY_TYPE_INSTANCE);
    rtcSetGeometryInstancedScene(g, w->shapes[w->shape[i]]);
    stand(g, stands + i * 12);
    rtcAttachGeometryByID(w->top, g, i);
  }
  {
    const float still[12] = {1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0};
    w->all = rtcNewGeometry(w->rt, RTC_GEOMETRY_TYPE_INSTANCE);
    rtcSetGeometryInstancedScene(w->all, flat);
    rtcReleaseScene(flat); // `all` keeps it
    stand(w->all, still);
    w->flat = m;
    rtcAttachGeometryByID(w->top, w->all, m);
  }
  rtcCommitScene(w->top);
  w->which = which;
  w->solid = plain;
  w->count = m;
  w->kinds = n;
  return w;
}
void street_slot(World* w, uint i, void* p) { w->slot[i] = p; }
/// the same street at another moment: only what has moved is its own
World* street_moment(const World* from, const uint* moved, const float* stands, uint n) {
  World* w = new World(*from);
  w->things = new RTCGeometry[w->count]{};
  w->top = rtcNewScene(w->rt);
  rtcAttachGeometryByID(w->top, w->all, w->flat);
  for (uint i = 0, k = 0; i < w->count; i++) {
    if (!from->things[i]) continue;
    if (k < n && moved[k] == i) {
      w->things[i] = rtcNewGeometry(w->rt, RTC_GEOMETRY_TYPE_INSTANCE);
      rtcSetGeometryInstancedScene(w->things[i], w->shapes[w->shape[i]]);
      stand(w->things[i], stands + k++ * 12);
    } else w->things[i] = from->things[i];
    rtcAttachGeometryByID(w->top, w->things[i], i);
  }
  rtcCommitScene(w->top);
  return w;
}
/// all: the street at each moment, the first of which the others were made from
void street_close(World* const* all, uint n) {
  const World* first = all[0];
  for (uint k = n; k-- > 0;) {
    World* w = all[k];
    rtcReleaseScene(w->top);
    for (uint i = 0; i < w->count; i++)
      if (w->things[i] && (k == 0 || w->things[i] != first->things[i])) rtcReleaseGeometry(w->things[i]);
    if (k) delete[] w->things, delete w;
  }
  for (uint i = 0; i < first->kinds; i++)
    if (first->shapes[i]) rtcReleaseScene(first->shapes[i]);
  rtcReleaseGeometry(first->all);
  rtcReleaseDevice(first->rt);
  delete[] first->things, delete[] first->shapes, delete[] first->shape, delete[] first->which, delete[] first->solid;
  delete first;
}
}
