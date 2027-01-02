//! The live picture: small and quick while the camera moves, then full size and sharper and sharper once it stops.
use std::collections::HashMap;
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};
use street_render::engine::{Engine, Parts};
use street_render::say;
use street_render::finish::{self, Denoiser, For, How};
use street_render::moving::Moving;

const AIM: f32 = 0.033; // seconds for each picture while moving
const STEPS: [u32; 7] = [1, 2, 4, 8, 16, 64, 160];
const GOOD: u32 = 16; // from here on the grain is cleaned by the slower, better way // when a picture that stands still is shown again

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
    /// with no folder, it waits for the browser's half to hand a street over, and writes it down in `keep` if there is one.
    /// slow: there is no graphics card, so moving pictures are made full size however long they take
    pub fn start(dir: Option<String>, keep: Option<String>, slow: bool) -> Self {
        let live = Live(Default::default());
        let l = live.clone();
        std::thread::spawn(move || {
            let parts = dir.map(Parts::Folder).unwrap_or_else(|| {
                let mut s = l.0 .1.wait_while(l.0 .0.lock().unwrap(), |s| !s.ready).unwrap();
                s.ready = false;
                let given = std::mem::take(&mut s.given);
                if let Some(to) = keep {
                    std::fs::create_dir_all(&to).unwrap();
                    given.iter().for_each(|(name, b)| std::fs::write(format!("{to}/{name}"), b).unwrap());
                }
                Parts::Given(given)
            });
            let mut v = View::open(parts);
            if slow {
                v.full_size();
            }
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
        b.extend(&shot.rgba);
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
    let dir = [dirs::picture_dir(), dirs::home_dir()].into_iter().flatten().find(|d| d.is_dir()).unwrap_or_default();
    let f = (1..).map(|n| dir.join(format!("Street {n}.png"))).find(|f| !f.exists()).unwrap();
    s.save(&f.to_string_lossy());
    format!("Saved as {}", f.display())
}

pub struct Shot {
    pub rgba: Vec<u8>,
    pub far: Vec<f32>,
    pub w: u32,
    pub h: u32,
    pub secs: f32,
}

impl Shot {
    fn save(&self, file: &str) {
        let rgb: Vec<u8> = self.rgba.chunks_exact(4).flat_map(|p| [p[0], p[1], p[2]]).collect();
        finish::save(file, self.w as usize, self.h as usize, &rgb);
    }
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
    pub goal: f32, // seconds for each picture while moving
    took: Vec<f32>, // seconds for each of the last few
    pub say: bool,  // print what the time goes on
    quickly: Moving,
    stood: bool, // the picture on the card is of a camera that stands still
}

impl View {
    pub fn open(parts: Parts) -> Self {
        let mut engine = Engine::open(parts, false, 640, 400);
        let round: Vec<f32> = engine.parts.maybe("sky").unwrap_or_else(|| engine.parts.take("sky-round.bin")).chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect();
        let quickly = Moving::new(&engine, &round);
        let cleaner = Denoiser::new().map_err(|e| say!("NO DENOISER: {e}")).ok();
        say!("grain is cleaned on {}", cleaner.as_ref().map_or("nothing", |c| c.on));
        View { engine, cleaner, round, sky: vec![], halfway: None, camera: None, scale: 0.5, moving: (0, 0), goal: AIM, took: vec![], say: false, quickly, stood: false }
    }

    fn aim(&mut self, c: &Camera, w: u32, h: u32) {
        if (self.engine.w, self.engine.h) != (w, h) {
            self.engine.size(w, h);
        }
        self.engine.look(&c.world, c.fov);
        self.sky.clear();
        self.halfway = None;
        self.camera = Some(c.clone());
    }

    /// what is on the card, as a picture: the quick way, or the good one
    fn shoot(&mut self, t: Instant, good: bool, keep: bool) -> Shot {
        let (w, h) = (self.engine.w, self.engine.h);
        let traced = t.elapsed();
        let rgba = if good {
            let (colour, guides) = self.engine.picture();
            if self.sky.is_empty() {
                let c = self.camera.as_ref().unwrap();
                self.sky = finish::sky_seen(&self.round, (self.round.len() as f32 / 2.0).sqrt() as usize, &c.world, c.fov, w as usize, h as usize);
            }
            let how = How { w: w as usize, h: h as usize, halfway: self.halfway.as_deref(), sky: &self.sky, what: For::Good, held: self.quickly.exposure };
            let (rgb, exposure) = finish::picture(&colour, &guides, &how, self.cleaner.as_mut(), self.say);
            self.quickly.exposure = Some(exposure);
            rgb.chunks_exact(3).flat_map(|p| [p[0], p[1], p[2], 255]).collect()
        } else {
            self.quickly.picture(&self.engine, keep)
        };
        let shown = t.elapsed();
        let far = self.engine.depths();
        if self.say {
            say!("         {} samples: asked for {:.1} ms, all traced and finished {:.1} ms, distances {:.1} ms", self.engine.done, ms(traced), ms(shown), ms(t.elapsed() - shown));
        }
        Shot { rgba, far, w, h, secs: t.elapsed().as_secs_f32() }
    }

    fn full_size(&mut self) {
        self.goal = 1e9;
        self.scale = 1.0;
    }

    /// one small picture while the camera moves. Finds by itself how large it can be
    pub fn quick(&mut self, c: &Camera) -> Shot {
        let t = Instant::now();
        let size = |n: u32| ((n as f32 * self.scale / 16.0).round() as u32 * 16).max(64);
        let (w, h) = (size(c.w), size(c.h));
        if self.stood && self.engine.done > 0 {
            self.quickly.picture(&self.engine, true); // a good start: all that was gathered while standing still
        }
        self.stood = false;
        let resized = self.moving != (w, h);
        self.moving = (w, h);
        self.aim(c, w, h);
        self.engine.stir(self.quickly.count());
        self.engine.sample();
        let s = self.shoot(t, false, true);
        if resized {
            return s; // setting up another size takes a while of its own, and says nothing of how quick it will be
        }
        self.took.push(s.secs);
        if self.took.len() >= 4 {
            self.took.sort_by(f32::total_cmp);
            let usual = self.took[1];
            self.took.clear();
            // some of the time is the same for any size
            if !(self.goal * 0.75..self.goal * 1.15).contains(&usual) {
                self.scale = (self.scale * (self.goal * 0.95 / usual).sqrt().clamp(0.7, 1.4)).clamp(0.25, 1.0);
            }
        }
        s
    }

    /// the camera has stopped: start the full picture
    pub fn stand(&mut self, c: &Camera) {
        self.aim(c, c.w, c.h);
        self.stood = true;
    }

    /// carries on to the next picture worth showing, unless the camera moves first
    pub fn sharper(&mut self, same: &dyn Fn() -> bool) -> Option<Shot> {
        let t = Instant::now();
        let to = *STEPS.iter().find(|n| **n > self.engine.done)?;
        self.halfway = None;
        while self.engine.done < to {
            if to >= GOOD && self.engine.done == to / 2 {
                self.halfway = Some(self.engine.guides());
            }
            self.engine.sample();
            self.engine.wait();
            if !same() {
                return None;
            }
        }
        Some(self.shoot(t, to >= GOOD, false))
    }
}

fn ms(t: Duration) -> f32 {
    t.as_secs_f32() * 1000.0
}

/// moves the camera round by itself, and prints how quick every picture is
pub fn measure(dir: &str, small: bool) {
    let mut v = View::open(Parts::Folder(dir.into()));
    let (world, fov) = v.engine.first_camera();
    if small {
        v.full_size(); // without a graphics card, to see how it looks
    }
    let (sizes, turns) = if small { (vec![(480, 320)], 8) } else { (vec![(1500, 1000), (1920, 1080)], 90) };
    for (w, h) in sizes {
        say!("\nwindow {w} x {h}");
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
            if i % 15 == 0 || i == turns - 1 || (small && i == 2) {
                say!("moving, picture {i}: {} x {}, {:.0} ms", s.w, s.h, s.secs * 1000.0);
                s.save(&format!("moving-{h}-{i}.png"));
            }
            all.push(s.secs * 1000.0);
        }
        let mut l = all[turns / 3..].to_vec();
        l.sort_by(f32::total_cmp);
        say!("moving, once settled: {:.0} ms in the middle, {:.0} ms at the slowest", l[l.len() / 2], l[l.len() - 1]);
        let t = Instant::now();
        v.say = true;
        v.stand(&c);
        while let Some(s) = v.sharper(&|| true) {
            say!("still, {} samples: shown {:.2} s after stopping", v.engine.done, t.elapsed().as_secs_f32());
            s.save(&format!("still-{h}-{}.png", v.engine.done));
            if small && v.engine.done == 8 {
                // the same samples, both ways
                let quick = v.quickly.exposure.take();
                v.shoot(t, true, false).save("good.png");
                say!("exposure: quick {quick:?}, good {:?}", v.quickly.exposure);
                return;
            }
        }
    }
    say!("most memory of its own {}", street_render::memory::most());
}
