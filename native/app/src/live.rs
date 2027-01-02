//! The live picture: small and quick while the camera moves, then full size and sharper and sharper once it stops.
use std::collections::HashMap;
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};
use street_render::engine::{Engine, Parts};
use street_render::finish::{self, Denoiser, For, How};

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
    saved: Option<String>, // what came of it
    over: bool,
    given: HashMap<String, Vec<u8>>, // a street on its way from the browser's half
    ready: bool,                     // all of it is here
}

#[derive(Clone)]
pub struct Live(Arc<(Mutex<Shared>, Condvar)>);

impl Live {
    /// with no folder, it waits for the browser's half to hand a street over
    pub fn start(dir: Option<String>) -> Self {
        let live = Live(Default::default());
        let l = live.clone();
        std::thread::spawn(move || {
            let parts = dir.map(Parts::Folder).unwrap_or_else(|| {
                let mut s = l.0 .1.wait_while(l.0 .0.lock().unwrap(), |s| !s.ready).unwrap();
                s.ready = false;
                Parts::Given(std::mem::take(&mut s.given))
            });
            let mut v = View::open(parts);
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

    /// a piece of a street. The last is its list of contents
    pub fn give(&self, name: &str, more: bool, body: &[u8]) {
        self.change(|s| {
            let to = s.given.entry(name.into()).or_default();
            if !more {
                to.clear();
            }
            to.extend_from_slice(body);
            s.ready = name == "scene.json";
        });
    }

    pub fn look(&self, c: Camera) {
        self.change(|s| {
            s.want = Some(c);
            s.at = Some(Instant::now());
        });
    }
    /// keeps the picture that is showing, and says where
    pub fn save(&self) -> String {
        self.change(|s| s.save = true);
        let (mut s, _) = self.0 .1.wait_timeout_while(self.0 .0.lock().unwrap(), Duration::from_secs(20), |s| s.saved.is_none()).unwrap();
        s.saved.take().unwrap_or("It could not be saved".into())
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
                let said = last.as_ref().map_or("There is no picture yet".into(), keep);
                self.change(|s| s.saved = Some(said));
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

/// in the person's own Pictures folder, under a name that is free
fn keep(s: &Shot) -> String {
    let home = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")).map(std::path::PathBuf::from).unwrap_or_default();
    let dir = [home.join("Pictures"), home].into_iter().find(|d| d.is_dir()).unwrap_or_default();
    let f = (1..).map(|n| dir.join(format!("Street {n}.png"))).find(|f| !f.exists()).unwrap();
    finish::save(&f.to_string_lossy(), s.w as usize, s.h as usize, &s.rgb);
    format!("Saved as {}", f.display())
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
    moving: (u32, u32),
    took: Vec<f32>, // seconds for each of the last few
    pub say: bool,  // print what the time goes on
    exposure: Option<f32>,
}

impl View {
    pub fn open(parts: Parts) -> Self {
        let mut engine = Engine::open(parts, false, 640, 400);
        let round = engine.parts.maybe("sky").unwrap_or_else(|| engine.parts.take("sky-round.bin")).chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect();
        let cleaner = Denoiser::new().map_err(|e| println!("NO DENOISER: {e}")).ok();
        println!("grain is cleaned on {}", cleaner.as_ref().map_or("nothing", |c| c.on));
        View { engine, cleaner, round, sky: vec![], halfway: None, camera: None, scale: 0.5, moving: (0, 0), took: vec![], say: false, exposure: None }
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

    fn shoot(&mut self, t: Instant, what: For) -> Shot {
        let (colour, guides) = self.engine.picture();
        if self.say {
            println!("         traced and brought back: {:.1} ms", t.elapsed().as_secs_f32() * 1000.0);
        }
        let (w, h) = (self.engine.w, self.engine.h);
        let how = How { w: w as usize, h: h as usize, halfway: self.halfway.as_deref(), sky: &self.sky, what, held: self.exposure };
        let (rgb, exposure) = finish::picture(&colour, &guides, &how, self.cleaner.as_mut(), self.say);
        self.exposure = Some(exposure);
        Shot { rgb, far: self.engine.depths(), w, h, secs: t.elapsed().as_secs_f32() }
    }

    /// one small picture while the camera moves. Finds by itself how large it can be
    pub fn quick(&mut self, c: &Camera) -> Shot {
        let t = Instant::now();
        let size = |n: u32| ((n as f32 * self.scale / 16.0).round() as u32 * 16).max(64);
        let (w, h) = (size(c.w), size(c.h));
        let resized = self.moving != (w, h);
        self.moving = (w, h);
        self.aim(c, w, h);
        self.engine.sample();
        let s = self.shoot(t, For::Moving);
        if resized {
            return s; // setting up another size takes a while of its own, and says nothing of how quick it will be
        }
        self.took.push(s.secs);
        if self.took.len() >= 4 {
            self.took.sort_by(f32::total_cmp);
            let usual = self.took[1];
            self.took.clear();
            // some of the time is the same for any size
            if !(AIM * 0.75..AIM * 1.15).contains(&usual) {
                self.scale = (self.scale * (AIM * 0.95 / usual).sqrt().clamp(0.7, 1.4)).clamp(0.25, 1.0);
            }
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
            if to >= 16 && self.engine.done == to / 2 {
                self.halfway = Some(self.engine.guides());
            }
            self.engine.sample();
            self.engine.wait();
            if !same() {
                return None;
            }
        }
        Some(self.shoot(t, if to < 16 { For::Soon } else { For::Good }))
    }
}

/// moves the camera round by itself, and prints how quick every picture is
pub fn measure(dir: &str, small: bool) {
    let mut v = View::open(Parts::Folder(dir.into()));
    let (world, fov) = v.engine.first_camera();
    let (sizes, turns) = if small { (vec![(960, 640)], 3) } else { (vec![(1500, 1000), (1920, 1080)], 90) };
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
            v.say = i == turns - 1;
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
        v.say = true;
        v.stand(&c);
        while let Some(s) = v.sharper(&|| true) {
            println!("still, {} samples: shown {:.2} s after stopping", v.engine.done, t.elapsed().as_secs_f32());
            finish::save(&format!("still-{h}-{}.png", v.engine.done), s.w as usize, s.h as usize, &s.rgb);
        }
    }
    println!("most memory of its own {}", street_render::memory::most());
}
