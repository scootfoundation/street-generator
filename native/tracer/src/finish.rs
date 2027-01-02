//! From light to a picture: the app's own finishing steps (js/trace.js, js/guides.js, js/glint.js, js/vivid.js) for daylight,
//! with Intel's Open Image Denoise run as it is meant to be, on the card.
use half::f16;
use rayon::prelude::*;
use std::time::Instant;

type Rgb = [f32; 3];

/// colour and direction of what each pixel shows, from the three packed sheets the tracer keeps
pub fn guides(g: &[u32]) -> (Vec<Rgb>, Vec<Rgb>) {
    let n = g.len() / 3;
    let two = |v: u32| (f16::from_bits(v as u16).to_f32(), f16::from_bits((v >> 16) as u16).to_f32());
    (0..n)
        .into_par_iter()
        .map(|i| {
            let ((r, gr), (b, z), (x, y)) = (two(g[i]), two(g[n + i]), two(g[2 * n + i]));
            ([r, gr, b], [x, y, z])
        })
        .unzip()
}

fn gist(p: Rgb) -> f32 {
    p[0] + p[1] * 0.7 + p[2] * 0.5
}

/// one guide with its grain gone, by how far it differs from what it was halfway
fn steady(a: &[Rgb], halfway: &[Rgb], w: usize, h: usize) -> Vec<Rgb> {
    let d: Vec<f32> = a.iter().zip(halfway).map(|(a, b)| (gist(*a) - gist(*b)).powi(2).min(0.01)).collect();
    (0..w * h)
        .into_par_iter()
        .map(|i| {
            let (x, y) = (i % w, i / w);
            let around = |r: usize| (y.saturating_sub(r)..=(y + r).min(h - 1)).flat_map(move |j| (x.saturating_sub(r)..=(x + r).min(w - 1)).map(move |k| j * w + k));
            let (mut s, mut n) = (0.0, 0.0);
            for j in around(2) {
                s += d[j];
                n += 1.0;
            }
            let noise = (s / n as f32).sqrt();
            if noise < 0.0015 {
                return a[i];
            }
            let q = -1.0 / (2.0 * (2.5 * noise).powi(2));
            let (mut o, mut t) = ([0.0; 3], 0.0);
            for j in around(3) {
                let k = (((a[j][0] - a[i][0]).powi(2) + (a[j][1] - a[i][1]).powi(2) + (a[j][2] - a[i][2]).powi(2)) * q).exp();
                for c in 0..3 {
                    o[c] += a[j][c] * k;
                }
                t += k;
            }
            o.map(|v| v / t)
        })
        .collect()
}

/// Intel's Open Image Denoise, if it is beside the program
fn denoise(px: &mut [Rgb], albedo: &[Rgb], normal: &[Rgb], w: usize, h: usize) -> Result<String, Box<dyn std::error::Error>> {
    use libloading::{Library, Symbol};
    use std::ffi::{c_char, c_void, CStr};
    type P = *mut c_void;
    let name = if cfg!(windows) { "OpenImageDenoise.dll" } else { "libOpenImageDenoise.so.2" };
    let beside = std::env::current_exe()?.parent().unwrap().join(name);
    // Safety: the calls below are as its header has them
    unsafe {
        let lib = Library::new(&beside).or_else(|_| Library::new(name))?;
        macro_rules! call { ($n:literal, $t:ty) => {{ let s: Symbol<$t> = lib.get($n)?; *s }}; }
        let device = call!(b"oidnNewDevice", unsafe extern "C" fn(i32) -> P)(0);
        call!(b"oidnCommitDevice", unsafe extern "C" fn(P))(device);
        let kind = call!(b"oidnGetDeviceInt", unsafe extern "C" fn(P, *const c_char) -> i32)(device, c"type".as_ptr());
        let new_buffer = call!(b"oidnNewBuffer", unsafe extern "C" fn(P, usize) -> P);
        let write = call!(b"oidnWriteBuffer", unsafe extern "C" fn(P, usize, usize, *const c_void));
        let read = call!(b"oidnReadBuffer", unsafe extern "C" fn(P, usize, usize, *mut c_void));
        let image = call!(b"oidnSetFilterImage", unsafe extern "C" fn(P, *const c_char, P, i32, usize, usize, usize, usize, usize));
        let set = call!(b"oidnSetFilterBool", unsafe extern "C" fn(P, *const c_char, bool));
        let filter = call!(b"oidnNewFilter", unsafe extern "C" fn(P, *const c_char) -> P)(device, c"RT".as_ptr());
        let size = w * h * 12;
        for (k, d) in [(c"color", &*px), (c"albedo", albedo), (c"normal", normal)] {
            let b = new_buffer(device, size);
            write(b, 0, size, d.as_ptr().cast());
            image(filter, k.as_ptr(), b, 3, w, h, 0, 0, 0);
        }
        let out = new_buffer(device, size);
        image(filter, c"output".as_ptr(), out, 3, w, h, 0, 0, 0);
        set(filter, c"hdr".as_ptr(), true);
        set(filter, c"cleanAux".as_ptr(), true);
        call!(b"oidnCommitFilter", unsafe extern "C" fn(P))(filter);
        let run = call!(b"oidnExecuteFilter", unsafe extern "C" fn(P));
        run(filter);
        let t = Instant::now();
        run(filter); // again, to time it on its own
        println!("         the cleaning by itself: {:.1} ms", t.elapsed().as_secs_f32() * 1000.0);
        let mut why: *const c_char = std::ptr::null();
        if call!(b"oidnGetDeviceError", unsafe extern "C" fn(P, *mut *const c_char) -> i32)(device, &mut why) != 0 {
            return Err(CStr::from_ptr(why).to_string_lossy().into_owned().into());
        }
        read(out, 0, size, px.as_mut_ptr().cast());
        std::mem::forget(lib);
        Ok(["?", "on the processor", "on an Intel card", "on an NVIDIA card", "on an AMD card", "on an Apple card"].get(kind as usize).unwrap_or(&"?").to_string())
    }
}

/// glare round the sun's reflections
fn glint(px: &mut [Rgb], w: usize, h: usize) {
    let s = ((w as f32 / 750.0).round() as usize).max(1);
    let mut found: std::collections::HashMap<usize, [f64; 6]> = Default::default();
    for (i, p) in px.iter().enumerate() {
        let top = p[0].max(p[1]).max(p[2]);
        if !(top > 15.0) {
            continue;
        }
        let (x, y, k) = (i % w, i / w, 1.0 - 15.0 / top as f64);
        let e = top as f64 * k;
        let g = found.entry(y / s * w + x / s).or_default();
        for (j, v) in [x as f64 * e, y as f64 * e, e, p[0] as f64 * k, p[1] as f64 * k, p[2] as f64 * k].into_iter().enumerate() {
            g[j] += v;
        }
    }
    let mut list: Vec<_> = found.into_values().collect();
    list.sort_by(|a, b| b[2].total_cmp(&a[2]));
    list.truncate(3000);
    let wide = w as f64 * 0.08;
    let core = (w as f64 / 1000.0).powi(2) * 2.0;
    let k = 0.25 / (std::f64::consts::PI * ((1.0 + wide * wide / core).ln() - 1.0));
    for g in list {
        let (cx, cy) = (g[0] / g[2], g[1] / g[2]);
        let r = wide.min((g[3].max(g[4]).max(g[5]) * k / 0.0004).sqrt());
        for y in (cy - r).ceil().max(0.0) as usize..=((cy + r) as usize).min(h - 1) {
            for x in (cx - r).ceil().max(0.0) as usize..=((cx + r) as usize).min(w - 1) {
                let d = (x as f64 - cx).powi(2) + (y as f64 - cy).powi(2);
                if d < r * r {
                    let v = k / (d + core) * (1.0 - d / (r * r)).powi(2);
                    for c in 0..3 {
                        px[y * w + x][c] += (g[3 + c] * v) as f32;
                    }
                }
            }
        }
    }
}

/// smooth look-up in a small picture
fn tap(a: &[Rgb], w: usize, h: usize, u: f32, v: f32) -> Rgb {
    let x = (u * w as f32 - 0.5).max(0.0).min(w as f32 - 1.001);
    let y = (v * h as f32 - 0.5).max(0.0).min(h as f32 - 1.001);
    let (i, j) = (x as usize, y as usize);
    let (f, g) = (x - i as f32, y - j as f32);
    std::array::from_fn(|k| {
        let q = |i: usize, j: usize| a[j * w + i][k];
        (q(i, j) * (1.0 - f) + q(i + 1, j) * f) * (1.0 - g) + (q(i, j + 1) * (1.0 - f) + q(i + 1, j + 1) * f) * g
    })
}

/// local exposure, which follows edges
fn even(px: &[Rgb], w: usize, h: usize, amount: f32) -> Vec<f32> {
    let z = ((w as f32 / 360.0).round() as usize).max(1);
    let (sw, sh) = (w.div_ceil(z), h.div_ceil(z));
    let lum = |p: &Rgb| ((p[0] * 0.25 + p[1] * 0.65 + p[2] * 0.1).min(40.0) + 0.004).log2();
    let small: Vec<f32> = (0..sw * sh)
        .into_par_iter()
        .map(|i| {
            let (x, y, mut s, mut n) = (i % sw, i / sw, 0.0, 0.0);
            for j in y * z..h.min(y * z + z) {
                for k in x * z..w.min(x * z + z) {
                    s += lum(&px[j * w + k]);
                    n += 1.0;
                }
            }
            s / n
        })
        .collect();
    let blur = |a: &[f32]| -> Vec<f32> {
        let r = 16;
        let mean = |f: &dyn Fn(usize) -> f32, at: usize, len: usize| {
            let (lo, hi) = (at.saturating_sub(r), (at + r).min(len - 1));
            (lo..=hi).map(f).sum::<f32>() / (hi - lo + 1) as f32
        };
        let t: Vec<f32> = (0..sw * sh).map(|i| mean(&|x| a[i / sw * sw + x], i % sw, sw)).collect();
        (0..sw * sh).map(|i| mean(&|y| t[y * sw + i % sw], i / sw, sh)).collect()
    };
    let m = blur(&small);
    let v = blur(&small.iter().map(|a| a * a).collect::<Vec<_>>());
    let a: Vec<f32> = m.iter().zip(&v).map(|(q, v)| { let d = (v - q * q).max(0.0); d / (d + 0.5) }).collect();
    let b: Vec<f32> = m.iter().zip(&a).map(|(q, a)| q * (1.0 - a)).collect();
    let both: Vec<Rgb> = blur(&a).into_iter().zip(blur(&b)).map(|(a, b)| [a, b, 0.0]).collect();
    let mean = small.iter().sum::<f32>() / small.len() as f32;
    (0..w * h)
        .into_par_iter()
        .map(|i| {
            let t = tap(&both, sw, sh, ((i % w) as f32 + 0.5) / w as f32, ((i / w) as f32 + 0.5) / h as f32);
            ((mean - (t[0] * lum(&px[i]) + t[1])) * amount).clamp(-1.6, 2.0).exp2()
        })
        .collect()
}

/// light scattered in the lens
fn veil(px: &[Rgb], w: usize, h: usize, glare: f32, top: f32) -> Vec<Rgb> {
    let mut levels: Vec<(Vec<Rgb>, usize, usize)> = vec![];
    for _ in 0..7 {
        let (a, lw, lh) = levels.last().map_or((px, w, h), |l| (&l.0[..], l.1, l.2));
        let (w2, h2) = (lw / 2, lh / 2);
        if w2 < 4 || h2 < 4 {
            break;
        }
        let b = (0..w2 * h2)
            .into_par_iter()
            .map(|i| {
                let q = i / w2 * 2 * lw + i % w2 * 2;
                let mut o = [0.0; 3];
                for p in [a[q], a[q + 1], a[q + lw], a[q + lw + 1]] {
                    let part = (top / p[0].max(p[1]).max(p[2]).max(1e-6)).min(1.0) / 4.0;
                    for k in 0..3 {
                        o[k] += p[k] * part;
                    }
                }
                o
            })
            .collect();
        levels.push((b, w2, h2));
    }
    let mut up: Option<(Vec<Rgb>, usize, usize)> = None;
    for (b, lw, lh) in levels.into_iter().rev() {
        let o = (0..lw * lh)
            .into_par_iter()
            .map(|i| {
                let (x, y) = ((i % lw) as i32, (i / lw) as i32);
                let (mut s, mut t) = ([0.0; 3], 0.0);
                for j in -1..=1i32 {
                    for k in -1..=1i32 {
                        let p = b[(y + j).clamp(0, lh as i32 - 1) as usize * lw + (x + k).clamp(0, lw as i32 - 1) as usize];
                        let e = ((2 - k.abs()) * (2 - j.abs())) as f32;
                        for c in 0..3 {
                            s[c] += p[c] * e;
                        }
                        t += e;
                    }
                }
                let s = s.map(|v| v / t);
                match &up {
                    Some((u, uw, uh)) => {
                        let q = tap(u, *uw, *uh, (x as f32 + 0.5) / lw as f32, (y as f32 + 0.5) / lh as f32);
                        std::array::from_fn(|k| s[k] * 0.45 + q[k] * 0.55)
                    }
                    None => s,
                }
            })
            .collect();
        up = Some((o, lw, lh));
    }
    let (u, uw, uh) = up.unwrap();
    (0..w * h)
        .into_par_iter()
        .map(|i| {
            let q = tap(&u, uw, uh, ((i % w) as f32 + 0.5) / w as f32, ((i / w) as f32 + 0.5) / h as f32);
            std::array::from_fn(|k| px[i][k] * (1.0 - glare) + q[k] * glare)
        })
        .collect()
}

fn vivid(z: Rgb, gain: f32) -> f32 {
    let top = z[0].max(z[1]).max(z[2]);
    let strong = (top - z[0].min(z[1]).min(z[2])) / (top + 0.08);
    let t = ((strong - 0.3) / 0.5).clamp(0.0, 1.0);
    gain - (gain - 0.9).max(0.0) * t * t * (3.0 - 2.0 * t)
}

/// film response, by day
fn develop(px: &[Rgb], w: usize, h: usize) -> Vec<u8> {
    let px = veil(px, w, h, 0.02, 400.0);
    let lum = |p: &Rgb| p[0] * 0.2126 + p[1] * 0.7152 + p[2] * 0.0722;
    let key = (px.par_iter().map(|p| lum(p).clamp(0.004, 4.0).ln() as f64).sum::<f64>() / px.len() as f64).exp() as f32;
    let mut exposure = 2.3 * (0.092 / key).powf(0.82);
    let mut l: Vec<f32> = px.iter().step_by(7).map(lum).collect();
    l.sort_by(f32::total_cmp);
    let hi = 1.2 / l[(l.len() as f32 * 0.9) as usize];
    if hi < exposure {
        exposure = hi * (exposure / hi).powf(0.25);
    }
    println!("         key {key:.4}, exposure {exposure:.3}");
    let local = even(&px, w, h, 0.2);
    const M: [Rgb; 3] = [[0.8424, 0.0784, 0.0792], [0.0423, 0.8786, 0.0791], [0.0424, 0.0784, 0.8792]];
    const I: [Rgb; 3] = [[1.1969, -0.098, -0.099], [-0.0529, 1.1519, -0.0989], [-0.053, -0.098, 1.1511]];
    let f = |x: f32| {
        let a = x * x;
        let b = a * a;
        15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232
    };
    let punch = 0.65;
    (0..w * h)
        .into_par_iter()
        .flat_map_iter(|i| {
            let e = exposure * local[i];
            let p = [px[i][0] * e * 0.985, px[i][1] * e, px[i][2] * e * 1.05];
            let c: Rgb = std::array::from_fn(|k| {
                let v = (M[k][0] * p[0] + M[k][1] * p[1] + M[k][2] * p[2]).max(1e-10);
                f(((v.log2() + 12.47393) / 16.5).clamp(0.0, 1.0))
            });
            let l = lum(&c);
            let c = c.map(|v| l + (v.max(0.0).powf(1.12) - l) * 1.15);
            let z: Rgb = std::array::from_fn(|k| {
                let y = (I[k][0] * c[0] + I[k][1] * c[1] + I[k][2] * c[2]).clamp(0.0, 1.0);
                y + punch * 2.6 * y * (1.0 - y) * if y < 0.36 { y - 0.36 } else { (y - 0.36) * (1.1 - 0.45 * y) }
            });
            let m = lum(&z);
            let cool = 0.014 * (1.0 - m) * (1.0 - m) * m * 6.0;
            let warm = 0.03 * m * m * (1.35 - m);
            let gain = vivid(z, 1.0 + punch * 0.28);
            (0..3).map(move |k| ((m + (z[k] - m) * gain + cool * [-0.3, 0.1, 1.0][k] + warm * [0.6, 0.1, -1.0][k]) * 255.0).round().clamp(0.0, 255.0) as u8)
        })
        .collect()
}

#[allow(clippy::too_many_arguments)]
pub fn save(out: &str, name: &str, w: usize, h: usize, colour: &[u32], halfway: &[u32], ends: &[u32], sky: &[f32]) {
    let n = w * h;
    let bytes = |d: &[u32]| d.iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<u8>>();
    std::fs::write(format!("{out}/{name}-colour.raw"), bytes(colour)).unwrap();
    let t = Instant::now();
    let light = |i: usize, k: usize| f32::from_bits(colour[k * n + i]);
    let raw: Vec<Rgb> = (0..n).map(|i| [light(i, 0), light(i, 1), light(i, 2)].map(|v| if v.is_finite() { v } else { 0.0 })).collect();
    let ((albedo, normal), (albedo0, normal0)) = (guides(ends), guides(halfway));
    let (albedo, normal) = (steady(&albedo, &albedo0, w, h), steady(&normal, &normal0, w, h));
    let normal: Vec<Rgb> = normal.into_iter().map(|n| n.map(|v| v * 2.0 - 1.0)).collect(); // kept as 0 to 1 until here
    println!("         guides steadied: {:.2}s", t.elapsed().as_secs_f32());
    let t = Instant::now();
    let mut px = raw.clone();
    match denoise(&mut px, &albedo, &normal, w, h) {
        Ok(on) => println!("         grain cleaned {on}: {:.2}s", t.elapsed().as_secs_f32()),
        Err(e) => println!("         GRAIN NOT CLEANED: {e}"),
    }
    let t = Instant::now();
    for i in 0..n {
        if raw[i][1] > 60.0 && px[i][0].max(px[i][1]).max(px[i][2]) > 30.0 {
            px[i] = raw[i];
        }
    }
    glint(&mut px, w, h);
    if sky.len() == n * 4 {
        for i in 0..n {
            let k = 1.0 - light(i, 3).min(1.0);
            for c in 0..3 {
                px[i][c] += sky[i * 4 + c] * k;
            }
        }
    }
    let rgb = develop(&px, w, h);
    println!("         developed: {:.2}s", t.elapsed().as_secs_f32());
    let f = std::fs::File::create(format!("{out}/{name}.png")).unwrap();
    let mut e = png::Encoder::new(std::io::BufWriter::new(f), w as u32, h as u32);
    e.set_color(png::ColorType::Rgb);
    e.set_compression(png::Compression::Fast);
    e.write_header().unwrap().write_image_data(&rgb).unwrap();
}
