//! One street on the card and the picture of it: how large it is and how it is cleaned, while the camera moves and once it stands still.
use std::time::{Duration, Instant};
use street_render::engine::{Engine, Parts};
use street_render::finish::{self, Denoiser, For, How, When};
use street_render::moving::Moving;
use street_render::say;

const AIM: f32 = 0.033; // seconds for each picture while moving
const STEPS: [u32; 7] = [1, 2, 4, 8, 16, 64, 160];
pub const FULL: u32 = STEPS[STEPS.len() - 1];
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

pub struct Shot {
    pub rgba: Vec<u8>,
    pub far: Vec<f32>,
    pub w: u32,
    pub h: u32,
    pub secs: f32,
}

impl Shot {
    pub fn save(&self, file: &str) {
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
        Self::new(Engine::open(parts, false, 640, 400))
    }

    pub fn new(engine: Engine) -> Self {
        let cleaner = Denoiser::new().map_err(|e| say!("NO DENOISER: {e}")).ok();
        say!("grain is cleaned on {}", cleaner.as_ref().map_or("nothing", |c| c.on));
        Self::with(engine, cleaner)
    }

    /// another street in place of this one. What took long to set up, and how large a moving picture can be, carry over
    pub fn swap(self, engine: Engine) -> Self {
        let View { engine: old, cleaner, quickly, scale, goal, say, .. } = self;
        drop((old, quickly)); // the card does not have to hold both for longer than it must
        View { scale, goal, say, ..Self::with(engine, cleaner) }
    }

    fn with(mut engine: Engine, cleaner: Option<Denoiser>) -> Self {
        let round: Vec<f32> = engine.parts.maybe("sky").unwrap_or_else(|| engine.parts.take("sky-round.bin")).chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect();
        let quickly = Moving::new(&engine, &round);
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
            let how = How { w: w as usize, h: h as usize, halfway: self.halfway.as_deref(), sky: &self.sky, what: For::Good, held: self.quickly.exposure, when: When::named(self.engine.scene["tod"].as_str()) };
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

    pub fn full_size(&mut self) {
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
