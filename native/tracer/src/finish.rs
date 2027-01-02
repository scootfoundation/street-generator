//! From light to a picture: the app's own finishing steps (js/trace.js, js/guides.js, js/glint.js, js/vivid.js) for day, dusk and night,
//! with Intel's Open Image Denoise run as it is meant to be, on the card.
use half::f16;
use libloading::{Library, Symbol};
use rayon::prelude::*;
use std::ffi::{c_char, c_void, CStr};
use std::time::Instant;

pub type Rgb = [f32; 3];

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

type P = *mut c_void;
macro_rules! call {
    ($lib:expr, $n:literal, $t:ty) => {{
        let s: Symbol<$t> = $lib.get($n).expect("a part of the denoiser is missing");
        *s
    }};
}

/// Intel's Open Image Denoise, if it is beside the program. Set up once for each size of picture, and let go when that changes
pub struct Denoiser {
    lib: Library,
    device: P,
    pub on: &'static str,
    made: [Option<Made>; 3],
}
/// what a picture is for. The denoiser is kept set up for one size of each
#[derive(Clone, Copy, PartialEq)]
pub enum For {
    Moving,
    Soon,
    Good,
}
struct Made {
    of: (usize, usize),
    filter: P,
    buffers: [P; 4],
}
// Safety: used from one thread at a time
unsafe impl Send for Denoiser {}

impl Denoiser {
    pub fn new() -> Result<Self, Box<dyn std::error::Error>> {
        let name = if cfg!(windows) { "OpenImageDenoise.dll" } else { "libOpenImageDenoise.so.2" };
        let beside = std::env::current_exe()?.parent().unwrap().join(name);
        // Safety: the calls here and below are as its header has them
        unsafe {
            let lib = Library::new(&beside).or_else(|_| Library::new(name))?;
            let device = call!(lib, b"oidnNewDevice", unsafe extern "C" fn(i32) -> P)(0);
            call!(lib, b"oidnCommitDevice", unsafe extern "C" fn(P))(device);
            let kind = call!(lib, b"oidnGetDeviceInt", unsafe extern "C" fn(P, *const c_char) -> i32)(device, c"type".as_ptr());
            let on = ["?", "the processor", "an Intel card", "an NVIDIA card", "an AMD card", "an Apple card"].get(kind as usize).unwrap_or(&"?");
            Ok(Denoiser { lib, device, on, made: [None, None, None] })
        }
    }

    fn free(&mut self, slot: usize) {
        if let Some(m) = self.made[slot].take() {
            unsafe {
                call!(self.lib, b"oidnReleaseFilter", unsafe extern "C" fn(P))(m.filter);
                for b in m.buffers {
                    call!(self.lib, b"oidnReleaseBuffer", unsafe extern "C" fn(P))(b);
                }
            }
        }
    }

    pub fn run(&mut self, px: &mut [Rgb], albedo: &[Rgb], normal: &[Rgb], w: usize, h: usize, what: For) -> Result<(), String> {
        let (slot, quick, sure) = (what as usize, what != For::Good, what == For::Good);
        let size = w * h * 12;
        if self.made[slot].as_ref().is_none_or(|m| m.of != (w, h)) {
            self.free(slot);
            unsafe {
                let filter = call!(self.lib, b"oidnNewFilter", unsafe extern "C" fn(P, *const c_char) -> P)(self.device, c"RT".as_ptr());
                let image = call!(self.lib, b"oidnSetFilterImage", unsafe extern "C" fn(P, *const c_char, P, i32, usize, usize, usize, usize, usize));
                let set = call!(self.lib, b"oidnSetFilterBool", unsafe extern "C" fn(P, *const c_char, bool));
                let buffers = [c"color", c"albedo", c"normal", c"output"].map(|k| {
                    let b = call!(self.lib, b"oidnNewBuffer", unsafe extern "C" fn(P, usize) -> P)(self.device, size);
                    image(filter, k.as_ptr(), b, 3, w, h, 0, 0, 0);
                    b
                });
                set(filter, c"hdr".as_ptr(), true);
                set(filter, c"cleanAux".as_ptr(), sure);
                let number = call!(self.lib, b"oidnSetFilterInt", unsafe extern "C" fn(P, *const c_char, i32));
                number(filter, c"maxMemoryMB".as_ptr(), 1200);
                if quick {
                    number(filter, c"quality".as_ptr(), 4);
                }
                call!(self.lib, b"oidnCommitFilter", unsafe extern "C" fn(P))(filter);
                self.made[slot] = Some(Made { of: (w, h), filter, buffers });
            }
        }
        let m = self.made[slot].as_ref().unwrap();
        unsafe {
            let write = call!(self.lib, b"oidnWriteBuffer", unsafe extern "C" fn(P, usize, usize, *const c_void));
            for (b, d) in m.buffers.iter().zip([&*px, albedo, normal]) {
                write(*b, 0, size, d.as_ptr().cast());
            }
            call!(self.lib, b"oidnExecuteFilter", unsafe extern "C" fn(P))(m.filter);
            let mut why: *const c_char = std::ptr::null();
            if call!(self.lib, b"oidnGetDeviceError", unsafe extern "C" fn(P, *mut *const c_char) -> i32)(self.device, &mut why) != 0 {
                return Err(CStr::from_ptr(why).to_string_lossy().into_owned());
            }
            call!(self.lib, b"oidnReadBuffer", unsafe extern "C" fn(P, usize, usize, *mut c_void))(m.buffers[3], 0, size, px.as_mut_ptr().cast());
        }
        Ok(())
    }
}

impl Denoiser {
    /// one guide with its own grain cleaned away. what: c"albedo" or c"normal"
    pub fn guide(&mut self, px: &mut [Rgb], what: &CStr, w: usize, h: usize) -> Result<(), String> {
        // Safety: as above. It reads and writes where the picture already is, and is done with it before this returns
        unsafe {
            let filter = call!(self.lib, b"oidnNewFilter", unsafe extern "C" fn(P, *const c_char) -> P)(self.device, c"RT".as_ptr());
            let size = w * h * 12;
            let b = call!(self.lib, b"oidnNewBuffer", unsafe extern "C" fn(P, usize) -> P)(self.device, size);
            call!(self.lib, b"oidnWriteBuffer", unsafe extern "C" fn(P, usize, usize, *const c_void))(b, 0, size, px.as_ptr().cast());
            let image = call!(self.lib, b"oidnSetFilterImage", unsafe extern "C" fn(P, *const c_char, P, i32, usize, usize, usize, usize, usize));
            for k in [what, c"output"] {
                image(filter, k.as_ptr(), b, 3, w, h, 0, 0, 0);
            }
            call!(self.lib, b"oidnSetFilterInt", unsafe extern "C" fn(P, *const c_char, i32))(filter, c"maxMemoryMB".as_ptr(), 1200);
            call!(self.lib, b"oidnCommitFilter", unsafe extern "C" fn(P))(filter);
            call!(self.lib, b"oidnExecuteFilter", unsafe extern "C" fn(P))(filter);
            let mut why: *const c_char = std::ptr::null();
            let bad = call!(self.lib, b"oidnGetDeviceError", unsafe extern "C" fn(P, *mut *const c_char) -> i32)(self.device, &mut why) != 0;
            let said = if bad { Err(CStr::from_ptr(why).to_string_lossy().into_owned()) } else { Ok(()) };
            call!(self.lib, b"oidnReadBuffer", unsafe extern "C" fn(P, usize, usize, *mut c_void))(b, 0, size, px.as_mut_ptr().cast());
            call!(self.lib, b"oidnReleaseFilter", unsafe extern "C" fn(P))(filter);
            call!(self.lib, b"oidnReleaseBuffer", unsafe extern "C" fn(P))(b);
            said
        }
    }
}

impl Drop for Denoiser {
    fn drop(&mut self) {
        (0..3).for_each(|i| self.free(i));
        unsafe { call!(self.lib, b"oidnReleaseDevice", unsafe extern "C" fn(P))(self.device) };
    }
}

/// glare round the sun's reflections
fn glint(px: &mut [Rgb], w: usize) {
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
    let spots: Vec<_> = list
        .into_iter()
        .map(|g| (g[0] / g[2], g[1] / g[2], wide.min((g[3].max(g[4]).max(g[5]) * k / 0.0004).sqrt()), [g[3], g[4], g[5]]))
        .collect();
    px.par_chunks_exact_mut(w).enumerate().for_each(|(y, row)| {
        for (cx, cy, r, light) in &spots {
            let dy = (y as f64 - cy).powi(2);
            if dy >= r * r {
                continue;
            }
            let half = (r * r - dy).sqrt();
            for x in (cx - half).ceil().max(0.0) as usize..=((cx + half) as usize).min(w - 1) {
                let d = (x as f64 - cx).powi(2) + dy;
                if d < r * r {
                    let v = k / (d + core) * (1.0 - d / (r * r)).powi(2);
                    for c in 0..3 {
                        row[x][c] += (light[c] * v) as f32;
                    }
                }
            }
        }
    });
}

/// smooth look-up in a small picture
pub fn tap(a: &[Rgb], w: usize, h: usize, u: f32, v: f32) -> Rgb {
    let x = (u * w as f32 - 0.5).max(0.0).min(w as f32 - 1.001);
    let y = (v * h as f32 - 0.5).max(0.0).min(h as f32 - 1.001);
    let (i, j) = (x as usize, y as usize);
    let (f, g) = (x - i as f32, y - j as f32);
    std::array::from_fn(|k| {
        let q = |i: usize, j: usize| a[j * w + i][k];
        (q(i, j) * (1.0 - f) + q(i + 1, j) * f) * (1.0 - g) + (q(i, j + 1) * (1.0 - f) + q(i + 1, j + 1) * f) * g
    })
}

/// for a small picture of how bright things are: the two numbers at each place that local exposure is worked out from, and the mean
pub fn local(small: &[f32], sw: usize, sh: usize) -> (Vec<Rgb>, f32) {
    let blur = |a: &[f32]| -> Vec<f32> {
        // along rows, then turned over and along rows again
        let along = |a: &[f32], w: usize, h: usize| -> Vec<f32> {
            let r = 16;
            let mut o = vec![0.0; w * h];
            let rows: Vec<Vec<f32>> = a
                .par_chunks_exact(w)
                .map(|row| {
                    let mut sum = vec![0f64; w + 1];
                    for i in 0..w {
                        sum[i + 1] = sum[i] + row[i] as f64;
                    }
                    (0..w)
                        .map(|i| {
                            let (lo, hi) = (i.saturating_sub(r), (i + r).min(w - 1) + 1);
                            ((sum[hi] - sum[lo]) / (hi - lo) as f64) as f32
                        })
                        .collect()
                })
                .collect();
            for (y, row) in rows.iter().enumerate() {
                for (x, v) in row.iter().enumerate() {
                    o[x * h + y] = *v;
                }
            }
            o
        };
        along(&along(a, sw, sh), sh, sw)
    };
    let m = blur(small);
    let v = blur(&small.iter().map(|a| a * a).collect::<Vec<_>>());
    let a: Vec<f32> = m.iter().zip(&v).map(|(q, v)| { let d = (v - q * q).max(0.0); d / (d + 0.5) }).collect();
    let b: Vec<f32> = m.iter().zip(&a).map(|(q, a)| q * (1.0 - a)).collect();
    let both: Vec<Rgb> = blur(&a).into_iter().zip(blur(&b)).map(|(a, b)| [a, b, 0.0]).collect();
    let mean = small.iter().sum::<f32>() / small.len() as f32;
    (both, mean)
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
    let (both, mean) = local(&small, sw, sh);
    (0..w * h)
        .into_par_iter()
        .map(|i| {
            let t = tap(&both, sw, sh, ((i % w) as f32 + 0.5) / w as f32, ((i / w) as f32 + 0.5) / h as f32);
            ((mean - (t[0] * lum(&px[i]) + t[1])) * amount).clamp(-1.6, 2.0).exp2()
        })
        .collect()
}

/// what scatters, as a picture half the size
pub fn scattered(px: &[Rgb], w: usize, h: usize, top: f32) -> (Vec<Rgb>, usize, usize) {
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
    up.unwrap()
}

/// light scattered in the lens
fn veil(px: &[Rgb], w: usize, h: usize, glare: f32, top: f32) -> Vec<Rgb> {
    let (u, uw, uh) = scattered(px, w, h, top);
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

/// from the usual brightness of a picture and a list of how bright its parts are. held: that of the picture before, which this one only moves towards
fn by_day(key: f32, l: &mut [f32], held: Option<f32>) -> f32 {
    let mut exposure = 2.3 * (0.092 / key).powf(0.82);
    l.sort_by(f32::total_cmp);
    let hi = 1.2 / l[(l.len() as f32 * 0.9) as usize];
    if hi < exposure {
        exposure = hi * (exposure / hi).powf(0.25);
    }
    if let Some(was) = held {
        exposure = was * (exposure / was).powf(0.3);
    }
    exposure
}

/// the light a picture is finished for
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum When {
    Day,
    Dusk,
    Night,
}

impl When {
    pub fn named(s: Option<&str>) -> When {
        match s {
            Some("dusk") => When::Dusk,
            Some("night") => When::Night,
            _ => When::Day,
        }
    }

    /// how much of the light spreads round bright things, and how bright they count as at most
    pub fn glare(self) -> (f32, f32) {
        if self == When::Day { (0.02, 400.0) } else { (0.06, 90.0) }
    }

    /// how much dark and bright parts are brought together
    pub fn local(self) -> f32 {
        if self == When::Dusk { 0.12 } else { 0.2 }
    }

    /// key: the usual brightness. l: some of the brightnesses. held: the exposure of the picture before
    pub fn exposure(self, key: f32, l: &mut [f32], held: Option<f32>) -> f32 {
        if self == When::Day { by_day(key, l, held) } else { self.by_lamps(key) }
    }

    /// by lamplight the exposure goes by the usual brightness alone, and only part of the way, so that the picture stays dark
    fn by_lamps(self, key: f32) -> f32 {
        let (e, k) = if self == When::Dusk { (2.7, 0.06f32) } else { (3.6, 0.015) };
        e * (k / key).powf(0.35)
    }
}

/// film response. held: the exposure of the picture before, which this one only moves towards
fn develop(px: &[Rgb], w: usize, h: usize, held: Option<f32>, when: When) -> (Vec<u8>, f32) {
    let day = when == When::Day;
    let (glare, top) = when.glare();
    let px = veil(px, w, h, glare, top);
    let lum = |p: &Rgb| p[0] * 0.2126 + p[1] * 0.7152 + p[2] * 0.0722;
    let key = (px.par_iter().map(|p| lum(p).clamp(0.004, 4.0).ln() as f64).sum::<f64>() / px.len() as f64).exp() as f32;
    let mut l: Vec<f32> = px.iter().step_by(7).map(lum).collect();
    let exposure = when.exposure(key, &mut l, held);
    let local = even(&px, w, h, when.local());
    let (red, blue) = match when {
        When::Day => (0.985, 1.05),
        When::Dusk => (0.93, 1.12),
        When::Night => (0.97, 1.1),
    };
    const M: [Rgb; 3] = [[0.8424, 0.0784, 0.0792], [0.0423, 0.8786, 0.0791], [0.0424, 0.0784, 0.8792]];
    const I: [Rgb; 3] = [[1.1969, -0.098, -0.099], [-0.0529, 1.1519, -0.0989], [-0.053, -0.098, 1.1511]];
    let f = |x: f32| {
        let a = x * x;
        let b = a * a;
        15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232
    };
    let punch = 0.65;
    let rgb = (0..w * h)
        .into_par_iter()
        .flat_map_iter(|i| {
            let e = exposure * local[i];
            let p = [px[i][0] * e * red, px[i][1] * e, px[i][2] * e * blue];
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
            let cool = (if day { 0.014 } else { 0.0 }) * (1.0 - m) * (1.0 - m) * m * 6.0;
            let warm = 0.03 * m * m * (1.35 - m);
            let gain = if day {
                vivid(z, 1.0 + punch * 0.28)
            } else {
                let t = (m / 0.4).clamp(0.0, 1.0);
                0.62 + 0.46 * t * t * (3.0 - 2.0 * t)
            };
            (0..3).map(move |k| ((m + (z[k] - m) * gain + cool * [-0.3, 0.1, 1.0][k] + warm * [0.6, 0.1, -1.0][k]) * 255.0).round().clamp(0.0, 255.0) as u8)
        })
        .collect();
    (rgb, exposure)
}

/// how a picture is to be finished
pub struct How<'a> {
    pub w: usize,
    pub h: usize,
    pub halfway: Option<&'a [u32]>, // the guides with half the samples. Without them the cleaner goes over the guides too
    pub sky: &'a [f32],             // behind the street: 4 numbers a pixel, top row first
    pub what: For,
    pub held: Option<f32>,
    pub when: When,
}

/// from light to a picture, 3 bytes a pixel, and the exposure it was given
pub fn picture(colour: &[u32], ends: &[u32], how: &How, mut cleaner: Option<&mut Denoiser>, say: bool) -> (Vec<u8>, f32) {
    let (w, h) = (how.w, how.h);
    let n = w * h;
    let mut t = Instant::now();
    let mut lap = |what: &str| {
        if say {
            say!("         {what}: {:.1} ms", t.elapsed().as_secs_f32() * 1000.0);
        }
        t = Instant::now();
    };
    let light = |i: usize, k: usize| f32::from_bits(colour[k * n + i]);
    let raw: Vec<Rgb> = (0..n).into_par_iter().map(|i| [light(i, 0), light(i, 1), light(i, 2)].map(|v| if v.is_finite() { v } else { 0.0 })).collect();
    let (mut albedo, mut normal) = guides(ends);
    if let Some(half) = how.halfway {
        let (albedo0, normal0) = guides(half);
        albedo = steady(&albedo, &albedo0, w, h);
        normal = steady(&normal, &normal0, w, h);
    }
    normal.par_iter_mut().for_each(|n| *n = n.map(|v| v * 2.0 - 1.0)); // kept as 0 to 1 until here
    if let (None, For::Good, Some(c)) = (how.halfway, how.what, cleaner.as_mut()) {
        for (px, what) in [(&mut albedo, c"albedo"), (&mut normal, c"normal")] {
            if let Err(e) = c.guide(px, what, w, h) {
                say!("GUIDE NOT CLEANED: {e}");
            }
        }
    }
    lap("guides ready");
    let mut px = raw.clone();
    let sky = |px: &mut Vec<Rgb>| {
        px.par_iter_mut().enumerate().for_each(|(i, p)| {
            let k = 1.0 - light(i, 3).min(1.0);
            for c in 0..3 {
                p[c] += how.sky[i * 4 + c] * k;
            }
        });
    };
    // with few samples an edge against the sky is stair-stepped, so there the sky goes in first and the cleaning smooths it
    let day = how.when == When::Day;
    let few = how.what != For::Good;
    if few {
        sky(&mut px);
    }
    if let Some(c) = cleaner {
        if let Err(e) = c.run(&mut px, &albedo, &normal, w, h, how.what) {
            say!("GRAIN NOT CLEANED: {e}");
        }
    }
    lap("grain cleaned");
    if !few {
        px.par_iter_mut().zip(&raw).for_each(|(p, r)| {
            let bright = if day { r[1] } else { r[0].min(r[1]).min(r[2]) };
            if bright > 60.0 && p[0].max(p[1]).max(p[2]) > 30.0 {
                *p = *r;
            }
        });
    }
    if day {
        glint(&mut px, w);
    }
    if !few {
        sky(&mut px);
    }
    lap("glints");
    let o = develop(&px, w, h, how.held, how.when);
    lap("developed");
    o
}

/// the sky a camera sees, from one picture of it all round
pub fn sky_seen(round: &[f32], rw: usize, world: &[f32; 16], fov: f32, w: usize, h: usize) -> Vec<f32> {
    let rh = round.len() / 4 / rw;
    let t = (fov.to_radians() / 2.0).tan();
    let (x, y) = (t * w as f32 / h as f32, t);
    (0..w * h)
        .into_par_iter()
        .flat_map_iter(|i| {
            let (u, v) = (((i % w) as f32 + 0.5) / w as f32 * 2.0 - 1.0, 1.0 - ((i / w) as f32 + 0.5) / h as f32 * 2.0);
            let d: Rgb = std::array::from_fn(|k| world[k] * u * x + world[4 + k] * v * y - world[8 + k]);
            let l = (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]).sqrt();
            let a = (d[2].atan2(d[0]) / std::f32::consts::TAU + 0.5) * rw as f32 - 0.5;
            let b = (((d[1] / l).asin() / std::f32::consts::PI + 0.5) * rh as f32 - 0.5).clamp(0.0, rh as f32 - 1.001);
            let (i, j) = (a.floor(), b.floor());
            let (f, g) = (a - i, b - j);
            let i = [i.rem_euclid(rw as f32) as usize % rw, (i + 1.0).rem_euclid(rw as f32) as usize % rw];
            let j = [j as usize * rw, (j as usize + 1) * rw];
            (0..4).map(move |k| {
                let q = |x: usize, y: usize| round[(j[y] + i[x]) * 4 + k];
                (q(0, 0) * (1.0 - f) + q(1, 0) * f) * (1.0 - g) + (q(0, 1) * (1.0 - f) + q(1, 1) * f) * g
            })
        })
        .collect()
}

pub fn save(file: &str, w: usize, h: usize, rgb: &[u8]) {
    let f = std::fs::File::create(file).unwrap();
    let mut e = png::Encoder::new(std::io::BufWriter::new(f), w as u32, h as u32);
    e.set_color(png::ColorType::Rgb);
    e.set_compression(png::Compression::Fast);
    e.write_header().unwrap().write_image_data(rgb).unwrap();
}
