//! The live picture: small and quick while the camera moves, then full size and sharper and sharper once it stops.
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};
use street_render::engine::Engine;
use street_render::finish::{self, Denoiser, How};

const AIM: f32 = 0.055; // seconds for each picture while moving
const STEPS: [u32; 5] = [2, 4, 16, 64, 160]; // when a picture that stands still is shown again
const SKY: usize = 4096; // dots across in the sky all round

#[derive(Clone, PartialEq)]
pub struct Camera {
    pub world: [f32; 16],
    pub fov: f32,
    pub w: u32,
    pub h: u32,
}

impl Camera {
    pub fn read(v: &serde_json::Value) -> Option<Self> {
        let l = v["world"].as_array().filter(|l| l.len() == 16)?;
        let mut world = [0.0; 16];
        for (a, b) in world.iter_mut().zip(l) {
            *a = b.as_f64().filter(|b| b.is_finite())? as f32;
        }
        let size = |k: &str| v[k].as_u64().map(|n| n.clamp(64, 4096) as u32);
        Some(Camera { world, fov: v["fov"].as_f64()?.clamp(1.0, 150.0) as f32, w: size("w")?, h: size("h")? })
    }
}

#[derive(Default)]
struct Shared {
    first: Option<String>,
    want: Option<Camera>,
    at: Option<Instant>, // when the camera last moved
    picture: Arc<Vec<u8>>,
    seq: u32,
    save: bool,
    over: bool,
}

#[derive(Clone)]
pub struct Live(Arc<(Mutex<Shared>, Condvar)>);

impl Live {
    pub fn start(dir: String) -> Self {
        let live = Live(Default::default());
        let l = live.clone();
        std::thread::spawn(move || {
            let mut v = View::open(&dir);
            let (world, fov) = v.engine.first_camera();
            l.change(|s| s.first = Some(serde_json::json!({ "world": world, "fov": fov }).to_string()));
            l.run(&mut v);
        });
        live
    }

    fn change(&self, f: impl FnOnce(&mut Shared)) {
        f(&mut self.0 .0.lock().unwrap());
        self.0 .1.notify_all();
    }

    pub fn look(&self, c: Camera) {
        self.change(|s| {
            s.want = Some(c);
            s.at = Some(Instant::now());
        });
    }
    pub fn save(&self) {
        self.change(|s| s.save = true);
    }
    pub fn stop(&self) {
        self.change(|s| s.over = true);
    }

    /// where the camera starts, once the street is on the card
    pub fn first(&self) -> String {
        let s = self.0 .1.wait_while(self.0 .0.lock().unwrap(), |s| s.first.is_none()).unwrap();
        s.first.clone().unwrap()
    }

    /// the first picture after this one, or nothing if none comes for a while
    pub fn next(&self, after: u32) -> Vec<u8> {
        let (s, _) = self.0 .1.wait_timeout_while(self.0 .0.lock().unwrap(), Duration::from_secs(5), |s| s.seq == after || s.seq == 0).unwrap();
        if s.seq == after {
            return vec![];
        }
        let p = s.picture.clone();
        drop(s);
        p.to_vec()
    }

    fn show(&self, v: &View, shot: &Shot, still: bool) {
        let (w, h) = (v.engine.w, v.engine.h);
        let mut b = Vec::with_capacity(24 + shot.far.len() * 4 + (w * h * 4) as usize);
        let seq = self.0 .0.lock().unwrap().seq + 1;
        for n in [seq, w, h, v.engine.done, (shot.secs * 1000.0) as u32, still as u32] {
            b.extend(n.to_le_bytes());
        }
        shot.far.iter().for_each(|f| b.extend(f.to_le_bytes()));
        shot.rgb.chunks_exact(3).for_each(|p| b.extend([p[0], p[1], p[2], 255]));
        self.change(|s| {
            s.picture = Arc::new(b);
            s.seq = seq;
        });
    }

    fn run(&self, v: &mut View) {
        let mut shown: Option<Camera> = None;
        let mut last: Option<Shot> = None;
        loop {
            let (want, moving) = {
                let s = self.0 .0.lock().unwrap();
                let full = v.engine.done == STEPS[STEPS.len() - 1];
                let s = self.0 .1.wait_while(s, |s| !s.over && !s.save && (s.want.is_none() || (s.want == shown && full))).unwrap();
                if s.over {
                    return;
                }
                (s.want.clone(), s.at.is_some_and(|t| t.elapsed() < Duration::from_millis(120)))
            };
            if std::mem::take(&mut self.0 .0.lock().unwrap().save) {
                if let Some(s) = &last {
                    let name = (1..).map(|n| format!("street-{n}.png")).find(|n| !std::path::Path::new(n).exists()).unwrap();
                    finish::save(&name, s.w as usize, s.h as usize, &s.rgb);
                    println!("saved {name}");
                }
            }
            let Some(c) = want else { continue };
            if moving {
                shown = None; // the small picture does not count
                let s = v.quick(&c);
                self.show(v, &s, false);
                last = Some(s);
                continue;
            }
            if shown.as_ref() != Some(&c) {
                v.stand(&c);
                shown = Some(c.clone());
            }
            let same = || {
                let s = self.0 .0.lock().unwrap();
                !s.over && s.want.as_ref() == Some(&c)
            };
            if let Some(s) = v.sharper(&same) {
                self.show(v, &s, true);
                last = Some(s);
            }
        }
    }
}

pub struct Shot {
    pub rgb: Vec<u8>,
    pub far: Vec<f32>,
    pub w: u32,
    pub h: u32,
    pub secs: f32,
}

pub struct View {
    pub engine: Engine,
    cleaner: Option<Denoiser>,
    round: Vec<f32>,
    sky: Vec<f32>,
    halfway: Option<Vec<u32>>,
    camera: Option<Camera>,
    scale: f32, // how small the picture is while moving
    exposure: Option<f32>,
}

impl View {
    pub fn open(dir: &str) -> Self {
        let engine = Engine::open(dir, false, 640, 400);
        let round = engine.file("sky-round.bin").chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect();
        let cleaner = Denoiser::new().map_err(|e| println!("NO DENOISER: {e}")).ok();
        println!("grain is cleaned on {}", cleaner.as_ref().map_or("nothing", |c| c.on));
        View { engine, cleaner, round, sky: vec![], halfway: None, camera: None, scale: 0.5, exposure: None }
    }

    fn aim(&mut self, c: &Camera, w: u32, h: u32) {
        if (self.engine.w, self.engine.h) != (w, h) {
            self.engine.size(w, h);
        }
        self.engine.look(&c.world, c.fov);
        self.sky = finish::sky_seen(&self.round, SKY, &c.world, c.fov, w as usize, h as usize);
        self.halfway = None;
        self.camera = Some(c.clone());
    }

    fn shoot(&mut self, t: Instant, quick: bool) -> Shot {
        let (colour, guides) = self.engine.picture();
        let (w, h) = (self.engine.w, self.engine.h);
        let how = How { w: w as usize, h: h as usize, halfway: self.halfway.as_deref(), sky: &self.sky, quick, sure: self.engine.done >= 16, held: self.exposure };
        let (rgb, exposure) = finish::picture(&colour, &guides, &how, self.cleaner.as_mut(), false);
        self.exposure = Some(exposure);
        Shot { rgb, far: self.engine.depths(), w, h, secs: t.elapsed().as_secs_f32() }
    }

    /// one small picture while the camera moves. Finds by itself how large it can be
    pub fn quick(&mut self, c: &Camera) -> Shot {
        let t = Instant::now();
        let size = |n: u32| ((n as f32 * self.scale / 16.0).round() as u32 * 16).max(64);
        let (w, h) = (size(c.w), size(c.h));
        self.aim(c, w, h);
        self.engine.sample();
        let s = self.shoot(t, true);
        // in steps, as another size has to be set up
        if s.secs > AIM * 1.25 {
            self.scale = (self.scale * 0.85).max(0.2);
        } else if s.secs < AIM * 0.7 {
            self.scale = (self.scale * 1.12).min(1.0);
        }
        s
    }

    /// the camera has stopped: start the full picture
    pub fn stand(&mut self, c: &Camera) {
        self.aim(c, c.w, c.h);
    }

    /// carries on to the next picture worth showing, unless the camera moves first
    pub fn sharper(&mut self, same: &dyn Fn() -> bool) -> Option<Shot> {
        let t = Instant::now();
        let to = *STEPS.iter().find(|n| **n > self.engine.done)?;
        self.halfway = None;
        while self.engine.done < to {
            if to >= 4 && self.engine.done == to / 2 {
                self.halfway = Some(self.engine.guides());
            }
            self.engine.sample();
            self.engine.wait();
            if !same() {
                return None;
            }
        }
        Some(self.shoot(t, to < 4))
    }
}

/// moves the camera round by itself, and prints how quick every picture is
pub fn measure(dir: &str, small: bool) {
    let mut v = View::open(dir);
    let (world, fov) = v.engine.first_camera();
    let (sizes, turns) = if small { (vec![(480, 320)], 3) } else { (vec![(1500, 1000), (1920, 1080)], 90) };
    for (w, h) in sizes {
        println!("\nwindow {w} x {h}");
        let mut c = Camera { world, fov, w, h };
        let mut all = vec![];
        for i in 0..turns {
            let a = (i as f32 * 0.02).sin() * 0.6;
            for k in 0..3 {
                let (x, z) = (world[k], world[8 + k]);
                c.world[k] = x * a.cos() - z * a.sin();
                c.world[8 + k] = x * a.sin() + z * a.cos();
            }
            let s = v.quick(&c);
            if i % 15 == 0 || i == turns - 1 {
                println!("moving, picture {i}: {} x {}, {:.0} ms", s.w, s.h, s.secs * 1000.0);
                finish::save(&format!("moving-{h}-{i}.png"), s.w as usize, s.h as usize, &s.rgb);
            }
            all.push(s.secs * 1000.0);
        }
        let mut l = all[turns / 3..].to_vec();
        l.sort_by(f32::total_cmp);
        println!("moving, once settled: {:.0} ms in the middle, {:.0} ms at the slowest", l[l.len() / 2], l[l.len() - 1]);
        let t = Instant::now();
        v.stand(&c);
        while let Some(s) = v.sharper(&|| true) {
            println!("still, {} samples: shown {:.2} s after stopping", v.engine.done, t.elapsed().as_secs_f32());
            finish::save(&format!("still-{h}-{}.png", v.engine.done), s.w as usize, s.h as usize, &s.rgb);
        }
    }
    println!("most memory of its own {}", street_render::memory::most());
}
