//! The sky on the processor: the sky's own drawing program from js/sky.js, which the page sends along, as C++.
use crate::cpu;
use libloading::Library;
use rayon::prelude::*;
use serde_json::Value;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

/// how often each dot of the sky is drawn, a little aside each time: as many dots in all whatever the size
fn passes(w: usize, h: usize) -> i32 {
    (6_000_000.0 / (w * h) as f32).round().clamp(1.0, 4.0) as i32
}

const HEAD: &str = r#"#include "cpu.h"
using namespace metal;
typedef int3 ivec3; typedef uint3 uvec3; typedef float2 vec2; typedef float3 vec3; typedef float4 vec4;
IN float atan(float a, float b) { return atan2(a, b); }
struct Volume { const uint8_t* at; int n; }; // one of its colours
struct Flat { const float4* at; int w, h; };
/// between the eight dots round a place, going round at the edges
static IN float texture(const Volume& N, vec3 p) {
  const int n = N.n;
  const float3 q = fract(p) * float(n) - .5f, f = floor(q), t = q - f;
  const int3 a = __builtin_convertvector(f, int3);
  const int x0 = a.x < 0 ? n - 1 : a.x, x1 = x0 + 1 == n ? 0 : x0 + 1, y0 = (a.y < 0 ? n - 1 : a.y) * n, y1 = y0 + n == n * n ? 0 : y0 + n, z0 = (a.z < 0 ? n - 1 : a.z) * n * n, z1 = z0 + n * n == n * n * n ? 0 : z0 + n * n;
  const uint8_t* d = N.at;
  const float4 lo{float(d[z0 + y0 + x0]), float(d[z0 + y1 + x0]), float(d[z1 + y0 + x0]), float(d[z1 + y1 + x0])}, hi{float(d[z0 + y0 + x1]), float(d[z0 + y1 + x1]), float(d[z1 + y0 + x1]), float(d[z1 + y1 + x1])};
  const float4 c = lo + (hi - lo) * t.x;
  const float2 e = c.xz + (c.yw - c.xz) * t.y;
  return (e.x + (e.y - e.x) * t.z) * (1.f / 255.f);
}
static IN float4 texture(const Flat& C, vec2 p) {
  const float x = fract(p.x) * C.w - .5f, y = clamp(p.y, 0.f, 1.f) * C.h - .5f, a = floor(x), b = floor(y);
  const int x0 = a < 0 ? C.w - 1 : int(a), x1 = (x0 + 1) % C.w, y0 = b < 0 ? 0 : int(b), y1 = y0 + 1 < C.h ? y0 + 1 : y0;
  return mix(mix(C.at[y0 * C.w + x0], C.at[y0 * C.w + x1], x - a), mix(C.at[y1 * C.w + x0], C.at[y1 * C.w + x1], x - a), y - b);
}
#define OWN static thread_local
OWN Volume N_g, N_b;
OWN Flat C;
"#;

/// in place of a word that stands by itself
fn whole(s: &str, word: &str, by: &str) -> String {
    let mut o = String::new();
    let mut last = 0;
    for (i, _) in s.match_indices(word) {
        if !s[..i].ends_with(|c: char| c.is_alphanumeric() || c == '_') {
            o += &s[last..i];
            o += by;
            last = i + word.len();
        }
    }
    o + &s[last..]
}

/// one drawing program for a shape the size of the picture, as C++
fn program(glsl: &str) -> String {
    let (mut globals, mut names) = (String::new(), vec![]);
    let mut s = glsl.to_string();
    while let Some(a) = s.find("uniform ") {
        let b = a + s[a..].find(';').unwrap() + 1;
        let (kind, list) = s[a + 8..b - 1].split_once(' ').unwrap();
        if !kind.starts_with("sampler") {
            globals += &format!("OWN {kind} {list};\n");
            names.extend(list.split(',').map(|n| (kind.to_string(), n.trim().to_string())));
        }
        s.replace_range(a..b, "");
    }
    for cut in ["precision highp float;", "precision highp sampler3D;", "in vec2 u;", "out vec4 o;"] {
        s = s.replace(cut, "");
    }
    // which colour of the clouds' noise it asks for
    while let Some(a) = s.find("texture(N,") {
        let open = a + 7;
        let mut deep = 0;
        let end = open + s[open..].find(|c| { deep += (c == '(') as i32 - (c == ')') as i32; c == ')' && deep == 0 }).unwrap();
        let which = s[end + 1..end + 3].trim_start_matches('.').to_string();
        assert!(which == "g" || which == "b", "the sky asks for another colour of its noise: {which}");
        s.replace_range(end + 1..end + 3, "");
        s.replace_range(a..a + 10, &format!("texture(N_{which},"));
    }
    for (is, n) in [("vec2", "float2"), ("vec3", "float3"), ("vec4", "float4"), ("ivec3", "int3"), ("uvec3", "uint3")] {
        s = whole(&s, &format!("{is}("), &format!("metal::{n}("));
    }
    let at = s.find("void main()").expect("the sky's program has no main");
    let s = format!("{}static vec4 look(vec2 u, vec2 gl_FragCoord) {{ vec4 o; {} return o; }}", &s[..at], &s[at + 11..]);
    // numbers such as `.5` and `1.` get their zeros, which the next step counts on
    let mut t = String::new();
    let c: Vec<char> = s.chars().collect();
    for (i, k) in c.iter().enumerate() {
        let digit = |j: Option<&char>| j.is_some_and(|c| c.is_ascii_digit());
        let before = i.checked_sub(1).and_then(|j| c.get(j));
        if *k == '.' && !digit(before) && digit(c.get(i + 1)) {
            t.push('0');
        }
        t.push(*k);
        if *k == '.' && digit(before) && !digit(c.get(i + 1)) {
            t.push('0');
        }
    }
    let sets: String = names.iter().map(|(kind, n)| match kind.as_str() {
        "float" | "int" => format!("  {n} = *v++;\n"),
        k => format!("  for (int i = 0; i < {}; i++) {n}[i] = *v++;\n", &k[3..]),
    }).collect();
    format!("{HEAD}{globals}{}
struct Told {{ const float* v; const uint8_t *g, *b; const float4* air; int n, w, h; }};
/// every row is told all of it again: another sky may be drawn at the same time
extern \"C\" void sky_row(const Told& it, float* to, int w, int h, int y, int x0, int x1, int passes) {{
  N_g = {{it.g, it.n}}; N_b = {{it.b, it.n}}; C = {{it.air, it.w, it.h}};
  const float* v = it.v;
{sets}  for (int x = x0; x < x1; x++) {{
    vec3 s(0.f);
    for (int i = 0; i < passes; i++) {{
      JIT = vec2{{(fract(i * .7549f + .25f) - .5f) / w, (fract(i * .5698f + .25f) - .5f) / h}};
      s += look(vec2{{(x + .5f) / w, (y + .5f) / h}}, vec2{{x + .5f, y + .5f}}).xyz;
    }}
    s /= float(passes);
    to[x * 4] = s.x; to[x * 4 + 1] = s.y; to[x * 4 + 2] = s.z; to[x * 4 + 3] = 1.f;
  }}
}}
", cpu::words(&t)).replace("JIT = ", if names.iter().any(|n| n.1 == "jit") { "jit = " } else { "(void)" })
}

#[repr(C)]
struct Told {
    v: *const f32,
    g: *const u8,
    b: *const u8,
    air: *const f32,
    n: i32,
    w: i32,
    h: i32,
}
// Safety: only ever read
unsafe impl Sync for Told {}

type Row = unsafe extern "C" fn(&Told, *mut f32, i32, i32, i32, i32, i32, i32);

fn rows(lib: &Library, told: &Told, w: usize, h: usize, passes: u32) -> Vec<f32> {
    let mut o = vec![0f32; w * h * 4];
    // Safety: made by program(), and each row writes only its own part
    let row = unsafe { lib.get::<Row>(b"sky_row").unwrap() };
    o.par_chunks_exact_mut(w * 4).with_max_len(1).enumerate().for_each(|(y, r)| unsafe { row(told, r.as_mut_ptr(), w as i32, h as i32, y as i32, 0, w as i32, passes as i32) });
    o
}

/// the noise that clouds are made of: two of its colours, n dots each way
fn grown(glsl: &str, n: usize) -> [Vec<u8>; 2] {
    let lib = cpu::made("noise", &program(glsl));
    let slices: Vec<Vec<f32>> = (0..n).into_par_iter().map(|z| {
        let z = (z as f32 + 0.5) / n as f32;
        rows(lib, &Told { v: &z, g: std::ptr::null(), b: std::ptr::null(), air: std::ptr::null(), n: 1, w: 1, h: 1 }, n, n, 1)
    }).collect();
    [1, 2].map(|k| slices.iter().flat_map(|s| s.iter().skip(k).step_by(4)).map(|c| (c.clamp(0.0, 1.0) * 255.0 + 0.5) as u8).collect())
}

pub struct Sky {
    lib: &'static Library,
    values: Vec<f32>,
    noise: [Vec<u8>; 2],
    air: Vec<f32>,
    size: [i32; 3],
}

impl Sky {
    /// what the page says of its sky: a line of JSON, then the air's table. Gives back the JSON too
    pub fn read(b: &[u8]) -> (Self, Value) {
        let end = b.iter().position(|c| *c == b'\n').unwrap();
        let v: Value = serde_json::from_slice(&b[..end]).unwrap();
        let n = |k: &str| v[k].as_u64().unwrap() as usize;
        let text = |k: &str| v[k].as_str().unwrap();
        let air: Vec<f32> = b[end + 1..].chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect();
        assert_eq!(air.len(), n("aw") * n("ah") * 4);
        let values = v["values"].as_array().unwrap().iter().map(|v| v.as_f64().unwrap() as f32).collect();
        (Sky { lib: cpu::made("sky", &program(text("code"))), values, noise: grown(text("grow"), n("noise")), air, size: ["noise", "aw", "ah"].map(|k| n(k) as i32) }, v)
    }

    fn told(&self) -> Told {
        let [n, w, h] = self.size;
        Told { v: self.values.as_ptr(), g: self.noise[0].as_ptr(), b: self.noise[1].as_ptr(), air: self.air.as_ptr(), n, w, h }
    }

    /// four numbers a dot, lowest row first
    pub fn draw(&self, w: usize, h: usize, passes: u32) -> Vec<f32> {
        rows(self.lib, &self.told(), w, h, passes)
    }

    /// what the camera sees of it, highest row first, as far as it gets before it is told to stop. The rest is NaN
    pub fn begin(&self, w: usize, h: usize, stop: &AtomicBool) -> Vec<f32> {
        let mut o = vec![f32::NAN; w * h * 4];
        let next = Mutex::new(o.chunks_exact_mut(w * 4).enumerate());
        let (told, row) = (self.told(), unsafe { self.lib.get::<Row>(b"sky_row").unwrap() });
        // the browser needs some of the processor too
        std::thread::scope(|s| {
            for _ in 0..std::thread::available_parallelism().map_or(1, |n| n.get() - 1).max(1) {
                s.spawn(|| {
                    while !stop.load(Ordering::Relaxed) {
                        let Some((y, r)) = next.lock().unwrap().next() else { break };
                        // Safety: as in rows()
                        unsafe { row(&told, r.as_mut_ptr(), w as i32, h as i32, (h - 1 - y) as i32, 0, w as i32, passes(w, h)) };
                    }
                });
            }
        });
        o
    }

    /// draws what is still missing of it, where the street does not hide it
    pub fn finish(&self, seen: &mut [f32], w: usize, h: usize, hidden: impl Fn(usize) -> bool + Sync) {
        let (told, row) = (self.told(), unsafe { self.lib.get::<Row>(b"sky_row").unwrap() });
        seen.par_chunks_exact_mut(w * 4).with_max_len(1).enumerate().for_each(|(y, r)| {
            let wanted = |x: &usize| r[x * 4].is_nan() && !hidden(y * w + x);
            let (first, last) = ((0..w).find(wanted), (0..w).rfind(wanted));
            if let (Some(a), Some(b)) = (first, last) {
                // Safety: as in rows()
                unsafe { row(&told, r.as_mut_ptr(), w as i32, h as i32, (h - 1 - y) as i32, a as i32, b as i32 + 1, passes(w, h)) };
            }
            r.iter_mut().filter(|v| v.is_nan()).for_each(|v| *v = 0.0);
        });
    }
}
