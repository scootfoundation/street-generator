//! What is to be built and made, in order. The editing page asks; a second page, which nobody sees, builds each street and hands it over;
//! then it goes to the live picture or becomes a finished one. Only the newest street is worth building for the live picture.
use crate::live::Live;
use crate::render::{self, Order};
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::sync::{mpsc, Arc, Condvar, Mutex};
use std::time::Duration;
use street_render::engine::Parts;
use street_render::hand::Hands;
use street_render::say;

#[derive(Clone)]
struct Job {
    id: u32,
    picture: bool, // a finished picture, not the live one
    ask: Value,    // all the page said of it: the builder gets it as it is
}

#[derive(Default)]
struct Shared {
    street: Option<Job>, // for the live picture, not begun
    pictures: VecDeque<Job>,
    doing: Option<Job>, // in the builder's hands
    hands: Hands,
    making: bool, // a finished picture is being traced
    told: Vec<Value>, // every picture asked for, and how far it is
    wrong: Option<(u32, String)>, // the last street that could not be built
    seq: u32,
    keep: Option<String>,
}

#[derive(Clone)]
pub struct Desk {
    shared: Arc<(Mutex<Shared>, Condvar)>,
    live: Live,
    card: bool,
    make: mpsc::Sender<(Job, Parts)>,
}

impl Desk {
    /// keep: a folder where the next street handed over is also written down. card: there is a graphics card for finished pictures
    pub fn new(live: Live, keep: Option<String>, card: bool) -> Self {
        let (make, orders) = mpsc::channel::<(Job, Parts)>();
        let desk = Desk { shared: Arc::new((Mutex::new(Shared { keep, ..Default::default() }), Condvar::new())), live, card, make };
        let d = desk.clone();
        std::thread::spawn(move || {
            for (job, parts) in orders {
                d.picture(job, parts);
            }
        });
        desk
    }

    fn change<T>(&self, f: impl FnOnce(&mut Shared) -> T) -> T {
        let mut s = self.shared.0.lock().unwrap();
        s.seq += 1;
        let r = f(&mut s);
        self.settle(s);
        r
    }

    /// after any change: everyone who waits for one looks again, and the live picture makes room for other work.
    /// A card does both well, as building is not its work; without one the processor does everything
    fn settle(&self, s: std::sync::MutexGuard<Shared>) {
        let enough = match (self.card, s.making, s.doing.is_some()) {
            (true, true, _) => Some(16),
            (false, true, _) | (false, _, true) => Some(1),
            _ => None,
        };
        drop(s);
        self.shared.1.notify_all();
        self.live.rest(enough);
    }

    /// the live picture is to show this street
    pub fn street(&self, ask: Value) {
        let id = number(&ask);
        self.change(|s| s.street = Some(Job { id, picture: false, ask }));
    }

    /// a finished picture is wanted
    pub fn order(&self, ask: Value) {
        let id = number(&ask);
        self.change(|s| {
            s.told.push(json!({ "id": id, "name": ask["name"], "state": "waiting", "done": 0, "of": ask["samples"] }));
            s.pictures.push_back(Job { id, picture: true, ask });
        });
    }

    pub fn cancel(&self, id: u32) {
        self.change(|s| {
            s.pictures.retain(|j| j.id != id);
            s.tell(id, json!({ "state": "stopped" }));
        });
    }

    /// what the builder is to do next, or nothing if there is nothing for a while
    pub fn job(&self) -> String {
        let idle = |s: &mut Shared| s.street.is_none() && (s.making || s.pictures.is_empty());
        let (mut s, _) = self.shared.1.wait_timeout_while(self.shared.0.lock().unwrap(), Duration::from_secs(20), idle).unwrap();
        let next = s.street.take().or_else(|| if s.making { None } else { s.pictures.pop_front() });
        s.hands = Hands::default();
        s.doing = next.clone();
        let Some(job) = next else { return "{}".into() };
        if job.picture {
            s.tell(job.id, json!({ "state": "building" }));
        }
        s.seq += 1;
        self.settle(s);
        let mut ask = job.ask;
        ask["picture"] = json!(job.picture);
        ask.to_string()
    }

    /// a piece of a street. of: the job it belongs to, if it has one. False: it is no longer wanted, and the builder can stop.
    /// Several pieces are on their way at once, so when a street is stopped some still arrive after the next has begun: those must not get into it
    pub fn give(&self, of: Option<u32>, name: &str, more: bool, body: &[u8]) -> bool {
        let mut s = self.shared.0.lock().unwrap();
        if of != s.doing.as_ref().map(|j| j.id) {
            return false;
        }
        if let Some(j) = &s.doing {
            let stale = if j.picture { s.is(j.id, "stopped") } else { s.street.is_some() };
            if stale {
                return false;
            }
        }
        s.hands.give(name, more, body);
        if !s.hands.whole {
            return true;
        }
        let parts = s.hands.take();
        let job = s.doing.take();
        let keep = s.keep.take();
        if job.as_ref().is_some_and(|j| j.picture) {
            s.making = true;
        }
        s.seq += 1;
        self.settle(s);
        if let (Some(to), Parts::Given(given)) = (keep, &parts) {
            std::fs::create_dir_all(&to).unwrap();
            given.iter().for_each(|(name, b)| std::fs::write(format!("{to}/{name}"), b).unwrap());
        }
        match job {
            Some(j) if j.picture => self.make.send((j, parts)).unwrap(),
            j => {
                let id = j.map_or(0, |j| j.id); // a page that builds its own street has no job
                let desk = self.clone();
                self.live.open(id, parts, move || desk.change(|s| s.wrong = Some((id, "The graphics card could not take this street.".into()))));
            }
        }
        true
    }

    /// the builder could not do it
    pub fn failed(&self, why: &str) {
        if !why.is_empty() {
            say!("NOT BUILT {why}");
        }
        self.change(|s| {
            let Some(j) = s.doing.take() else { return };
            if j.picture {
                if !s.is(j.id, "stopped") {
                    s.tell(j.id, json!({ "state": "failed", "why": "This street could not be built." }));
                }
            } else if s.street.is_none() {
                s.wrong = Some((j.id, why.into()));
            }
        });
    }

    fn picture(&self, job: Job, parts: Parts) {
        let n = |k: &str, or: u64, most: u64| job.ask[k].as_u64().unwrap_or(or).clamp(1, most) as u32;
        let word = |k: &str| job.ask[k].as_str().unwrap_or("").to_string();
        let file = render::free(&render::pictures().join("Street generator"), &word("file"));
        let o = Order { w: n("w", 2400, 8192), h: n("h", 1600, 8192), samples: n("samples", 160, 4096), file, card: self.card };
        let id = job.id;
        let tell = |done: u32| {
            self.change(|s| {
                let on = !s.is(id, "stopped");
                if on {
                    s.tell(id, json!({ "state": "tracing", "done": done }));
                }
                on
            })
        };
        // a picture that goes wrong must not take the app with it
        let made = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| render::make(parts, &o, &tell)));
        let made = made.unwrap_or_else(|_| Err("The renderer stopped. A smaller picture may work.".into()));
        self.change(|s| {
            s.making = false;
            match made {
                Ok(true) => s.tell(id, json!({ "state": "done", "file": o.file.to_string_lossy() })),
                Ok(false) => {}
                Err(why) => s.tell(id, json!({ "state": "failed", "why": why })),
            }
        });
    }

    /// how everything stands, as soon as it differs from what was told last
    pub fn state(&self, after: u32) -> String {
        let (s, _) = self.shared.1.wait_timeout_while(self.shared.0.lock().unwrap(), Duration::from_secs(20), |s| s.seq == after).unwrap();
        let wrong = s.wrong.as_ref().map(|(id, why)| json!({ "id": id, "why": why }));
        json!({ "seq": s.seq, "pictures": s.told, "wrong": wrong }).to_string()
    }

    /// where a finished picture is
    pub fn file(&self, id: u32) -> Option<std::path::PathBuf> {
        let s = self.shared.0.lock().unwrap();
        let q = s.told.iter().find(|q| q["id"] == id)?;
        Some(q["file"].as_str()?.into())
    }
}

impl Shared {
    fn tell(&mut self, id: u32, more: Value) {
        if let Some(q) = self.told.iter_mut().find(|q| q["id"] == id) {
            more.as_object().unwrap().iter().for_each(|(k, v)| q[k] = v.clone());
        }
    }
    fn is(&self, id: u32, state: &str) -> bool {
        self.told.iter().any(|q| q["id"] == id && q["state"] == state)
    }
}

fn number(ask: &Value) -> u32 {
    ask["id"].as_u64().unwrap_or(0) as u32
}
