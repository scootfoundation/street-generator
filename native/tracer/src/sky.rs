//! The sky on the processor: the sky's own drawing program from js/sky.js, which the page sends along, as C++.
use crate::cpu;
use libloading::Library;
use rayon::prelude::*;
use serde_json::Value;

const HEAD: &str = r#"#include "cpu.h"
using namespace metal;
typedef float2 vec2; typedef float3 vec3; typedef float4 vec4;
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
static Volume N_g, N_b;
static Flat C;
"#;

/// one drawing program for a shape the size of the picture, as C++
fn program(glsl: &str) -> String {
    let (mut globals, mut names) = (String::new(), vec![]);
    let mut s = glsl.to_string();
    while let Some(a) = s.find("uniform ") {
        let b = a + s[a..].find(';').unwrap() + 1;
        let (kind, list) = s[a + 8..b - 1].split_once(' ').unwrap();
        if !kind.starts_with("sampler") {
            globals += &format!("static {kind} {list};\n");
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
    for (is, n) in [("vec2", "float2"), ("vec3", "float3"), ("vec4", "float4")] {
        s = s.replace(&format!("{is}("), &format!("metal::{n}("));
    }
    let at = s.find("void main()").expect("the sky's program has no main");
    let s = format!("{}static vec3 look(vec2 u, vec2 gl_FragCoord) {{ vec4 o; {} return o.xyz; }}", &s[..at], &s[at + 11..]);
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
extern \"C\" void sky_set(const float* v, const uint8_t* g, const uint8_t* b, int n, const float* c, int w, int h) {{
  N_g = {{g, n}}; N_b = {{b, n}}; C = {{(const float4*)c, w, h}};
{sets}}}
extern \"C\" void sky_row(float* to, int w, int h, int y, int passes) {{
  for (int x = 0; x < w; x++) {{
    vec3 s(0.f);
    for (int i = 0; i < passes; i++) {{
      jit = vec2{{(fract(i * .7549f + .25f) - .5f) / w, (fract(i * .5698f + .25f) - .5f) / h}};
      s += look(vec2{{(x + .5f) / w, (y + .5f) / h}}, vec2{{x + .5f, y + .5f}});
    }}
    s /= float(passes);
    to[x * 4] = s.x; to[x * 4 + 1] = s.y; to[x * 4 + 2] = s.z; to[x * 4 + 3] = 1.f;
  }}
}}
", cpu::words(&t)).replace("static vec2 jit;", "static thread_local vec2 jit;")
}

pub struct Sky {
    lib: Library,
    code: String,
    values: Vec<f32>,
    data: Vec<Vec<u8>>, // two colours of noise
    air: Vec<[f32; 4]>,
    size: [i32; 3],
}

impl Sky {
    /// what the page says of its sky: a line of JSON, then the air's table and the noise
    pub fn read(b: &[u8]) -> (Self, Value) {
        let end = b.iter().position(|c| *c == b'\n').unwrap();
        let v: Value = serde_json::from_slice(&b[..end]).unwrap();
        let n = |k: &str| v[k].as_u64().unwrap() as usize;
        let code = v["code"].as_str().unwrap().to_string();
        let (w, h, d) = (n("aw"), n("ah"), n("noise"));
        let from = end + 1;
        let air: Vec<[f32; 4]> = b[from..from + w * h * 16].chunks_exact(16).map(|c| std::array::from_fn(|k| f32::from_le_bytes(c[k * 4..k * 4 + 4].try_into().unwrap()))).collect();
        let noise = &b[from + w * h * 16..];
        assert_eq!(noise.len(), d * d * d * 4);
        let data = [1, 2].map(|k| noise.iter().skip(k).step_by(4).copied().collect()).into();
        let values = v["values"].as_array().unwrap().iter().map(|v| v.as_f64().unwrap() as f32).collect();
        (Sky { lib: cpu::made("sky", &program(&code)), code, values, data, air, size: [d as i32, w as i32, h as i32] }, v)
    }

    /// the names of what its program is told, in order
    fn names(&self) -> Vec<String> {
        self.code.split("uniform ").skip(1).filter_map(|s| {
            let (kind, list) = s[..s.find(';').unwrap()].split_once(' ').unwrap();
            (!kind.starts_with("sampler")).then(|| list.split(',').map(|n| format!("{kind} {}", n.trim())).collect::<Vec<_>>())
        }).flatten().collect()
    }

    /// changes one of them
    pub fn tell(&mut self, name: &str, to: &[f32]) {
        let mut at = 0;
        for n in self.names() {
            let (kind, n) = n.split_once(' ').unwrap();
            let size = kind.strip_prefix("vec").map_or(1, |k| k.parse().unwrap());
            if n == name {
                self.values[at..at + size].copy_from_slice(to);
                return;
            }
            at += size;
        }
        panic!("the sky has no {name}");
    }

    /// four numbers a dot, lowest row first
    pub fn draw(&self, w: usize, h: usize, passes: u32) -> Vec<f32> {
        let mut o = vec![0f32; w * h * 4];
        // Safety: made above with these names, and each row writes only its own part
        unsafe {
            self.lib.get::<unsafe extern "C" fn(*const f32, *const u8, *const u8, i32, *const f32, i32, i32)>(b"sky_set").unwrap()(
                self.values.as_ptr(), self.data[0].as_ptr(), self.data[1].as_ptr(), self.size[0], self.air.as_ptr().cast(), self.size[1], self.size[2]);
            let row = self.lib.get::<unsafe extern "C" fn(*mut f32, i32, i32, i32, i32)>(b"sky_row").unwrap();
            o.par_chunks_exact_mut(w * 4).with_max_len(1).enumerate().for_each(|(y, r)| row(r.as_mut_ptr(), w as i32, h as i32, y as i32, passes as i32));
        }
        o
    }
}
