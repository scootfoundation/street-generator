//! The live picture: takes the camera from the page, and gives it pictures that are quick while it moves and sharper and sharper once it stops.
//! Another street can take the place of the one on show at any time.
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};
use street_render::engine::{Engine, Parts};

pub use crate::view::Camera;
use crate::view::{Shot, View, FULL};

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
    enough: Option<u32>, // samples at which a picture that stands still is left as it is for now
    opening: bool, // a street is being put on the card
    asked: u32,                   // how many streets have been handed in
    ready: Option<(u32, Engine)>, // one that is on the card, waiting to be shown, and its number
}

#[derive(Clone)]
pub struct Live(Arc<(Mutex<Shared>, Condvar)>);

impl Live {
    /// waits for a street: see open().
    /// slow: there is no graphics card, so moving pictures are made full size however long they take
    pub fn start(slow: bool) -> Self {
        let live = Live(Default::default());
        let l = live.clone();
        std::thread::spawn(move || l.run(slow));
        live
    }

    fn change<T>(&self, f: impl FnOnce(&mut Shared) -> T) -> T {
        let r = f(&mut self.0 .0.lock().unwrap());
        self.0 .1.notify_all();
        r
    }

    /// puts a street on the card, beside the one on show, and then shows it instead. id: the page's number for it.
    /// failed: called if the card cannot take it, or there is none
    pub fn open(&self, id: u32, parts: Parts, failed: impl FnOnce() + Send + 'static) {
        let nth = self.change(|s| {
            s.asked += 1;
            s.opening = true;
            s.asked
        });
        let live = self.clone();
        std::thread::spawn(move || {
            // the renderer stops where it is when something is missing: that must not take the app with it
            let e = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| Engine::open(parts, false, 640, 400)));
            let bad = e.is_err();
            live.change(|s| {
                // a later one may have been quicker
                if s.asked == nth {
                    s.ready = e.ok().map(|e| (id, e));
                    s.opening = false;
                }
            });
            if bad {
                failed();
            }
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
    /// other work needs the computer: a picture that stands still goes no further than this many samples until it is over
    pub fn rest(&self, enough: Option<u32>) {
        self.change(|s| s.enough = enough);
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

    /// seven numbers, the map of distances, then the picture: read in page/pictures.js
    fn show(&self, v: &View, shot: &Shot, still: bool, street: u32) {
        let (w, h) = (v.engine.w, v.engine.h);
        let mut b = Vec::with_capacity(28 + shot.far.len() * 4 + (w * h * 4) as usize);
        let seq = self.0 .0.lock().unwrap().seq + 1;
        for n in [seq, w, h, v.engine.done, (shot.secs * 1000.0) as u32, still as u32, street] {
            b.extend(n.to_le_bytes());
        }
        shot.far.iter().for_each(|f| b.extend(f.to_le_bytes()));
        b.extend(&shot.rgba);
        self.change(|s| {
            s.picture = Arc::new(b);
            s.seq = seq;
        });
    }

    fn run(&self, slow: bool) {
        let mut view: Option<View> = None;
        let mut street = 0;
        let mut shown: Option<Camera> = None;
        let mut last: Option<Shot> = None;
        loop {
            let (ready, want, moving) = {
                let s = self.0 .0.lock().unwrap();
                let done = view.as_ref().map_or(0, |v| v.engine.done);
                let idle = |s: &mut Shared| {
                    let full = done >= if slow && s.opening { 1 } else { s.enough.unwrap_or(FULL) };
                    !s.over && s.ready.is_none() && !(s.save && view.is_some()) && (view.is_none() || s.want.is_none() || (s.want == shown && full))
                };
                let mut s = self.0 .1.wait_while(s, idle).unwrap();
                if s.over {
                    return;
                }
                (s.ready.take(), s.want.clone(), s.at.is_some_and(|t| t.elapsed() < Duration::from_millis(120)))
            };
            if let Some((id, e)) = ready {
                let mut v = match view.take() {
                    Some(old) => old.swap(e),
                    None => View::new(e),
                };
                if slow {
                    v.full_size();
                }
                let (world, fov) = v.engine.first_camera();
                self.change(|s| s.first = Some(serde_json::json!({ "world": world, "fov": fov }).to_string()));
                view = Some(v);
                street = id;
                shown = None;
            }
            let Some(v) = &mut view else { continue };
            if self.change(|s| std::mem::take(&mut s.save)) {
                let said = last.as_ref().map_or("There is no picture yet".into(), keep);
                self.change(|s| s.saved = Some(said));
            }
            let Some(c) = want else { continue };
            if moving {
                shown = None; // the small picture does not count
                let s = v.quick(&c);
                self.show(v, &s, false, street);
                last = Some(s);
                continue;
            }
            if shown.as_ref() != Some(&c) {
                v.stand(&c);
                shown = Some(c.clone());
            }
            let same = || {
                let s = self.0 .0.lock().unwrap();
                !s.over && s.ready.is_none() && s.want.as_ref() == Some(&c)
            };
            if let Some(s) = v.sharper(&same) {
                self.show(v, &s, true, street);
                last = Some(s);
            }
        }
    }
}

/// in the person's own Pictures folder, under a name that is free
fn keep(s: &Shot) -> String {
    let f = crate::render::free(&crate::render::pictures(), "Street");
    s.save(&f.to_string_lossy());
    format!("Saved as {}", f.display())
}
