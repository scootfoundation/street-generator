//! The tracing program on the processor alone, for computers without a graphics card: the browser's program, turned into C++,
//! with Intel's Embree finding what each ray hits. Needs clang, and Embree's files (native/setup.sh fetches them).
use crate::accel::{self, Thing};
use crate::engine::Parts;
use crate::shader;
use libloading::Library;
use naga::{back::msl, valid};
use rayon::prelude::*;
use serde_json::Value;
use std::collections::HashMap;
use std::ffi::c_void;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::PathBuf;
use std::time::Instant;

const KINDS: [&str; 12] = ["RGBA8", "RGBA8S", "RGBA32F", "RGBA32U", "RG32U", "RGBA16F", "R32F", "R32U", "R16F", "R8", "RG16F", "RG32F"];

/// vectors from their parts, and numbers with a point, which C++ would take for the larger kind
pub fn words(s: &str) -> String {
    let mut o = String::with_capacity(s.len() * 5 / 4);
    let b = s.as_bytes();
    let word = |c: u8| c.is_ascii_alphanumeric() || c == b'_';
    let mut i = 0;
    while i < b.len() {
        let rest = &s[i..];
        if rest.starts_with("metal::") && (i == 0 || !word(b[i - 1])) {
            let end = 7 + rest[7..].find(|c: char| !c.is_ascii_alphanumeric() && c != '_').unwrap();
            let name = &rest[7..end];
            let vector = name.len() > 3 && name[..name.len() - 1].trim_start_matches("packed_").chars().all(|c| c.is_alphabetic()) && ["float2", "float3", "float4", "int2", "int3", "int4", "uint2", "uint3", "uint4", "bool2", "bool3", "bool4", "packed_float3", "packed_uint3"].contains(&name);
            if vector && rest[end..].starts_with('(') {
                o += &format!("metal::from<metal::{name}>");
            } else {
                o += &rest[..end];
            }
            i += end;
        } else if b[i].is_ascii_digit() && (i == 0 || (!word(b[i - 1]) && b[i - 1] != b'.')) {
            let mut j = i;
            while j < b.len() && (word(b[j]) || b[j] == b'.' || (b[j] == b'-' && b[j - 1] == b'e')) {
                j += 1;
            }
            o += &s[i..j];
            if s[i..j].contains('.') {
                o.push('f');
            }
            i = j;
        } else if word(b[i]) {
            let mut j = i;
            while j < b.len() && word(b[j]) {
                j += 1;
            }
            o += match &s[i..j] {
                "static_cast" => "metal::cast_to",
                "as_type" => "metal::bits_as",
                w => w,
            };
            i = j;
        } else {
            let c = rest.chars().next().unwrap();
            o.push(c);
            i += c.len_utf8();
        }
    }
    o
}

/// the program as C++: naga writes it in Apple's dialect, and cpu.h says what the words of that dialect mean here
pub fn program(wgsl: &str) -> String {
    let source = shader::with_distance(&shader::with_walks(wgsl));
    let m = naga::front::wgsl::parse_str(&source).unwrap_or_else(|e| panic!("{}", e.emit_to_string(&source)));
    let info = valid::Validator::new(valid::ValidationFlags::all(), valid::Capabilities::all()).validate(&m).unwrap_or_else(|e| panic!("{}", e.emit_to_string(&source)));
    let options = msl::Options { lang_version: (2, 4), fake_missing_bindings: true, zero_initialize_workgroup_memory: false, force_loop_bounding: false, ..Default::default() };
    let (s, _) = msl::write_string(&m, &info, &options, &Default::default()).unwrap();
    let places: HashMap<String, u32> = m.global_variables.iter().filter_map(|(_, g)| Some((g.name.clone()?.trim_end_matches('_').to_string(), g.binding.as_ref()?.binding))).collect();

    let s = s[s.find("struct ").unwrap()..].to_string();
    let o = words(&s);
    // what stands between walk_begin and walk_end is asked of each thing that a ray meets on its way
    let start = o.rfind("kernel void").unwrap();
    let mut text = String::new();
    for l in o[..start].lines() {
        let t = l.trim();
        text += &match t.strip_prefix("walk_begin(").and_then(|t| t.strip_suffix(");")) {
            Some(c) if !c.is_empty() => format!("walk({c}, [&]() __attribute__((always_inline)) {{"),
            _ if t.starts_with("walk_end(") && t.ends_with(");") => "});".into(),
            _ if t == "return_from_walk();" => "return;".into(),
            _ => l.to_string(),
        };
        text.push('\n');
    }
    // a choice between a vector kept close and one that is not: C++ cannot tell which it should be
    let mut text = text;
    let mut from = 0;
    while let Some(at) = text[from..].find(" : metal::from<metal::float3>(").map(|k| from + k) {
        from = at + 5;
        let start = text[..at].rfind([' ', '(']).unwrap() + 1;
        if text[..start].ends_with("? ") && !text[start..at].contains([')', '<']) {
            text.insert(at, ')');
            text.insert_str(start, "metal::float3(");
            from += 15;
        }
    }
    let text = text.replace("[[max_total_threads_per_threadgroup(64)]]", "");
    let mut main = String::new();
    let mut given = vec![];
    for l in o[start..].lines() {
        match l.find("[[") {
            Some(at) if l.trim_start().starts_with(',') => {
                let p = l[..at].trim_start_matches(", ").trim();
                main += &format!(", {p}\n");
                let (kind, name) = p.rsplit_once(' ').unwrap();
                if let Some(n) = places.get(name.trim_end_matches('_')) {
                    given.push(format!("*(std::remove_reference_t<{}>*)w->slot[{n}]", kind.trim_end_matches('&')));
                } else if kind.contains("_mslBufferSizes") {
                    given.push("none".into());
                } else {
                    given.push("metal::uint3(1u)".into());
                }
            }
            Some(at) => main += &format!("{}\n", &l[..at]),
            None => main += &format!("{l}\n"),
        }
    }
    format!(
        "#include \"cpu.h\"\n{text}{main}
/// all: the street at each moment. Every pixel starts at one of its own, and has the next one with every sample
extern \"C\" void street_row(World* const* all, uint n, uint done, uint x0, uint x1, uint y) {{
  static const _mslBufferSizes none{{}};
  for (uint x = x0; x < x1; x++) {{
    uint k = x * 1597334673u ^ y * 3812015801u;
    k = (k ^ k >> 15) * 2246822519u;
    World* w = world = all[((k ^ k >> 13) % n + done) % n];
    main_(metal::uint3{{x, y, 0}}, {});
  }}
}}\n",
        given.join(", ")
    )
}

const FLAGS: &[&str] = &["-std=c++17", "-O2", "-march=native", "-ffp-contract=fast", "-fno-math-errno", "-fno-trapping-math", "-fno-signed-zeros", "-fPIC", "-shared", "-w"];

/// C++ made ready to run. Kept for next time, as making it takes a while
pub fn made(name: &str, text: &str) -> Library {
    let head = include_str!("cpu.h");
    let mut h = DefaultHasher::new();
    (text, head, FLAGS, std::env::consts::ARCH, std::fs::read_to_string("/proc/cpuinfo").ok().and_then(|s| s.lines().find(|l| l.starts_with("flags")).map(String::from))).hash(&mut h);
    let beside = std::env::current_exe().unwrap().parent().unwrap().to_path_buf();
    let dir = beside.join("cpu");
    let to = dir.join(format!("{name}-{:016x}.so", h.finish()));
    if !to.exists() {
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("cpu.h"), head).unwrap();
        let source = dir.join(format!("{name}.cpp"));
        std::fs::write(&source, text).unwrap();
        let part = dir.join(format!("{name}-{}.part", std::process::id()));
        let include = [beside.join("include"), PathBuf::from("/usr/include")].into_iter().find(|p| p.join("embree4/rtcore.h").exists()).expect("no Embree: run native/setup.sh");
        let r = std::process::Command::new("clang++").args(FLAGS).arg("-I").arg(include).arg(source).arg("-o").arg(&part).arg(beside.join("libembree4.so.4")).arg("-lm").output().expect("clang++ is needed to render without a graphics card");
        assert!(r.status.success(), "{}", String::from_utf8_lossy(&r.stderr).lines().take(60).collect::<Vec<_>>().join("\n"));
        std::fs::rename(&part, &to).unwrap();
    }
    // Safety: made by this program from text of its own
    unsafe { Library::new(to).unwrap() }
}

#[repr(C)]
struct Sheet {
    at: *mut u8,
    w: u32,
    h: u32,
    d: u32,
    kind: u32,
}

type World = *mut c_void;

pub struct Street {
    lib: Library,
    worlds: Vec<World>, // the street at each moment: people move while the shutter is open
    pub scene: Value,
    pub parts: Parts,
    objects: Vec<Vec<u32>>, // where everything is at each of them
    things: Vec<Thing>,
    settings: Vec<u32>,
    targets: Vec<(u32, String, usize)>,
    held: Vec<Vec<u32>>,       // all that the program reads, kept where it is
    _sheets: Vec<Box<Sheet>>,  // and the pictures among it
    out: Vec<(u32, Vec<u32>, Box<Sheet>)>,
    pub w: u32,
    pub h: u32,
    pub done: u32,
}
// Safety: the pointers are into what it holds itself
unsafe impl Sync for Street {}
unsafe impl Send for Street {}

impl Street {
    pub fn open(mut parts: Parts, w: u32, h: u32) -> Self {
        let t = Instant::now();
        let scene: Value = serde_json::from_slice(&parts.take("scene.json")).unwrap();
        let wgsl = String::from_utf8(parts.maybe("program").unwrap_or_else(|| parts.take("tracer.wgsl"))).unwrap();
        let lib = made("program", &program(&wgsl));
        say!("{:7.2}s  program made", t.elapsed().as_secs_f32());

        let (mut slots, mut held, mut sheets, mut targets) = (vec![], vec![], vec![], vec![]);
        let (mut objects, mut materials, mut geometry, mut settings) = (vec![], vec![], 0, vec![]);
        for it in scene["list"].as_array().unwrap() {
            let b = it["binding"].as_u64().unwrap() as u32;
            let n = |k: &str| it[k].as_u64().unwrap() as u32;
            match it["kind"].as_str().unwrap() {
                "buffer" if b == 3 => {}
                "buffer" => {
                    let mut data = parts.words(it["file"].as_str().unwrap());
                    data.extend([0; 4]); // Embree may read a little past the last corner
                    match b {
                        0 => {
                            shader::settings(bytemuck::cast_slice_mut(&mut data), w, h);
                            settings = data;
                            continue;
                        }
                        4 => {
                            objects = data;
                            objects.truncate(objects.len() - 4);
                            continue;
                        }
                        5 => materials = data.clone(),
                        6 => geometry = held.len(),
                        _ => {}
                    }
                    slots.push((b, data.as_mut_ptr() as *mut c_void));
                    held.push(data);
                }
                "sampler" => {
                    let how = |k: &str| match it["d"][k].as_str() {
                        Some("repeat") => 1,
                        Some("mirror-repeat") => 2,
                        _ => 0,
                    };
                    let mut s = vec![(it["d"]["magFilter"] == "linear") as u32, how("addressModeU"), how("addressModeV"), how("addressModeW")];
                    slots.push((b, s.as_mut_ptr() as *mut c_void));
                    held.push(s);
                }
                _ => {
                    let format = it["format"].as_str().unwrap();
                    if it["file"].is_null() {
                        targets.push((b, format.to_string(), n("layers") as usize));
                        continue;
                    }
                    let mut data = parts.words(it["file"].as_str().unwrap());
                    let mut s = sheet(&mut data, n("w"), n("h"), n("layers"), format);
                    slots.push((b, &mut *s as *mut Sheet as *mut c_void));
                    held.push(data);
                    sheets.push(s);
                }
            }
        }
        if let Some(first) = parts.maybe("objects0.bin") {
            let first = crate::words(&first);
            objects[..first.len()].copy_from_slice(&first);
        }
        say!("{:7.2}s  street read", t.elapsed().as_secs_f32());

        let (list, things) = accel::things(&wgsl, &scene, &materials, &objects);
        let shapes: Vec<u32> = list.iter().flat_map(|l| [l.0, l.1, l.2]).collect();
        let which: Vec<u32> = things.iter().flat_map(|q| [q.shape as u32, q.id as u32]).collect();
        let stands: Vec<f32> = things.iter().flat_map(|q| accel::stands(&objects[q.id * accel::THING..])).collect();
        let solid: Vec<u8> = things.iter().map(|q| q.solid as u8).collect();
        let world = unsafe {
            let open = lib.get::<unsafe extern "C" fn(*const u32, *const u32, u32, *const u32, *const f32, *const u8, u32) -> World>(b"street_open").unwrap();
            open(held[geometry].as_ptr(), shapes.as_ptr(), list.len() as u32, which.as_ptr(), stands.as_ptr(), solid.as_ptr(), things.len() as u32)
        };
        say!("{:7.2}s  search trees: {} shapes, {} things", t.elapsed().as_secs_f32(), list.len(), things.len());
        let mut s = Street { lib, worlds: vec![world], scene, parts, objects: vec![objects], things, settings, targets, held, _sheets: sheets, out: vec![], w, h, done: 0 };
        for (b, p) in slots {
            s.slot(b, p);
        }
        s.slot(4, s.objects[0].as_ptr() as *mut c_void);
        s.slot(0, s.settings.as_ptr() as *mut c_void);
        s.out = s
            .targets
            .iter()
            .map(|(b, format, layers)| {
                let mut data = vec![0u32; (w * h) as usize * layers];
                let sheet = sheet(&mut data, w, h, *layers as u32, format);
                (*b, data, sheet)
            })
            .collect();
        for i in 0..s.out.len() {
            s.slot(s.out[i].0, &*s.out[i].2 as *const Sheet as *mut c_void);
        }
        let mut far = vec![0u32; (w * h) as usize];
        s.slot(41, far.as_mut_ptr() as *mut c_void);
        s.held.push(far);
        s
    }

    fn slot(&self, b: u32, p: *mut c_void) {
        unsafe { self.lib.get::<unsafe extern "C" fn(World, u32, *mut c_void)>(b"street_slot").unwrap()(self.worlds[0], b, p) }
    }

    /// one more sample for every pixel, on all there is
    pub fn sample(&mut self) {
        let row = unsafe { self.lib.get::<unsafe extern "C" fn(*const World, u32, u32, u32, u32, u32)>(b"street_row").unwrap() };
        let (w, h, done, worlds, n) = (self.w, self.h, self.done, self.worlds.as_ptr() as usize, self.worlds.len() as u32);
        const TILE: u32 = 16;
        let across = w.div_ceil(TILE);
        // Safety: each pixel writes only its own place in the picture
        (0..across * h.div_ceil(TILE)).into_par_iter().with_max_len(1).for_each(|i| {
            let (x, y) = (i % across * TILE, i / across * TILE);
            for y in y..h.min(y + TILE) {
                unsafe { row(worlds as *const World, n, done, x, w.min(x + TILE), y) };
            }
        });
        self.done += 1;
    }

    /// one more moment that the picture is made of. moved: which numbers of `objects` are not as they were at the first, and what they are
    pub fn moment(&mut self, moved: &[u32]) {
        let mut now = self.objects[0].clone();
        let mut which = vec![false; now.len() / accel::THING];
        for p in moved.chunks_exact(2) {
            now[p[0] as usize] = p[1];
            which[p[0] as usize / accel::THING] = true;
        }
        let (list, stands): (Vec<u32>, Vec<[f32; 12]>) = self.things.iter().enumerate().filter(|(_, q)| which[q.id]).map(|(i, q)| (i as u32, accel::stands(&now[q.id * accel::THING..]))).unzip();
        unsafe {
            let world = self.lib.get::<unsafe extern "C" fn(World, *const u32, *const f32, u32) -> World>(b"street_moment").unwrap()(self.worlds[0], list.as_ptr(), stands.as_ptr().cast(), list.len() as u32);
            self.lib.get::<unsafe extern "C" fn(World, u32, *mut c_void)>(b"street_slot").unwrap()(world, 4, now.as_ptr() as *mut c_void);
            self.worlds.push(world);
        }
        self.objects.push(now);
    }

    /// one of the sheets the program writes: 1 light, 24 what each pixel shows
    pub fn sheet(&self, b: u32) -> &[u32] {
        &self.out.iter().find(|s| s.0 == b).unwrap().1
    }
}

fn sheet(data: &mut [u32], w: u32, h: u32, d: u32, format: &str) -> Box<Sheet> {
    let (bytes, name) = shader::on_processor(format);
    assert!(data.len() * 4 >= w as usize * h as usize * d as usize * bytes, "a picture is not whole");
    Box::new(Sheet { at: data.as_mut_ptr() as *mut u8, w, h, d, kind: KINDS.iter().position(|k| *k == name).unwrap() as u32 })
}
