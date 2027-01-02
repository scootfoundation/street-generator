//! Finished pictures: one street, one camera, as many samples as asked for, and a file.
use std::path::{Path, PathBuf};
use street_render::cpu::Street;
use street_render::engine::{Engine, Parts};
use street_render::finish::{self, Denoiser, For, How, When};
use street_render::{say, sky::Sky, words};

pub struct Order {
    pub w: u32,
    pub h: u32,
    pub samples: u32,
    pub file: PathBuf,
    pub card: bool, // there is a graphics card to do it
}

/// makes it and saves it. tell(samples so far) says whether to go on. False: it was stopped
pub fn make(parts: Parts, o: &Order, tell: &dyn Fn(u32) -> bool) -> Result<bool, String> {
    let Some((colour, guides, sky, when)) = (if o.card { on_card(parts, o, tell) } else { on_processor(parts, o, tell) }) else { return Ok(false) };
    let mut cleaner = Denoiser::new().map_err(|e| say!("NO DENOISER: {e}")).ok();
    let how = How { w: o.w as usize, h: o.h as usize, halfway: None, sky: &sky, what: For::Good, held: None, when };
    let (rgb, _) = finish::picture(&colour, &guides, &how, cleaner.as_mut(), false);
    if let Some(dir) = o.file.parent() {
        std::fs::create_dir_all(dir).map_err(|e| format!("The folder {} could not be made: {e}", dir.display()))?;
    }
    std::fs::File::create(&o.file).map_err(|e| format!("{} could not be written: {e}", o.file.display()))?;
    finish::save(&o.file.to_string_lossy(), o.w as usize, o.h as usize, &rgb);
    Ok(true)
}

type Traced = (Vec<u32>, Vec<u32>, Vec<f32>, When); // the light, what each pixel shows, the sky behind it, and the time of day

fn on_card(parts: Parts, o: &Order, tell: &dyn Fn(u32) -> bool) -> Option<Traced> {
    let mut e = Engine::open(parts, false, o.w, o.h);
    // people are caught at so many moments while the shutter is open, each with its share of the samples
    let moments = (e.scene["N"].as_u64().unwrap_or(1) as u32).clamp(1, o.samples);
    let first = e.objects.clone();
    for m in 0..moments {
        if m > 0 {
            let mut now = first.clone();
            for p in words(&e.parts.take(&format!("moment{m}.bin"))).chunks_exact(2) {
                now[p[0] as usize] = p[1];
            }
            e.place(now);
        }
        while e.done < o.samples * (m + 1) / moments {
            e.sample();
            e.wait();
            if !tell(e.done) {
                return None;
            }
        }
    }
    let (colour, guides) = e.picture();
    let (world, fov) = e.first_camera();
    let sky = behind(&mut e.parts, &colour, &world, fov, o);
    Some((colour, guides, sky, When::named(e.scene["tod"].as_str())))
}

fn on_processor(parts: Parts, o: &Order, tell: &dyn Fn(u32) -> bool) -> Option<Traced> {
    let mut e = Street::open(parts, o.w, o.h, false);
    if !tell(0) {
        return None;
    }
    e.sample(o.samples);
    if !tell(o.samples) {
        return None;
    }
    let world: [f32; 16] = std::array::from_fn(|i| e.scene["world"][i].as_f64().unwrap() as f32);
    let fov = e.scene["fov"].as_f64().unwrap() as f32;
    let colour = e.sheet(1).to_vec();
    let sky = behind(&mut e.parts, &colour, &world, fov, o);
    Some((colour, e.sheet(24).to_vec(), sky, When::named(e.scene["tod"].as_str())))
}

/// the sky as this camera sees it: drawn here if the page only described it, otherwise from the page's picture of it all round
fn behind(parts: &mut Parts, colour: &[u32], world: &[f32; 16], fov: f32, o: &Order) -> Vec<f32> {
    let (w, h) = (o.w as usize, o.h as usize);
    if let Some(about) = parts.maybe("sky.about") {
        let mut seen = vec![f32::NAN; w * h * 4]; // none of it is drawn yet
        Sky::read(&about).0.finish(&mut seen, w, h, |i| f32::from_bits(colour[3 * w * h + i]) >= 1.0);
        return seen;
    }
    let round: Vec<f32> = parts.words("sky").into_iter().map(f32::from_bits).collect();
    finish::sky_seen(&round, (round.len() as f32 / 2.0).sqrt() as usize, world, fov, w, h)
}

pub fn pictures() -> PathBuf {
    [dirs::picture_dir(), dirs::home_dir()].into_iter().flatten().find(|d| d.is_dir()).unwrap_or_default()
}

/// this name in this folder, with a number after it if it is taken. Only what every system allows in a file's name is kept of it
pub fn free(dir: &Path, name: &str) -> PathBuf {
    let plain: String = name.chars().map(|c| if c.is_alphanumeric() || " -_,()'".contains(c) { c } else { ' ' }).collect();
    let plain = plain.split_whitespace().collect::<Vec<_>>().join(" ");
    let plain: String = if plain.is_empty() { "Street".into() } else { plain.chars().take(90).collect() };
    (1..).map(|n| dir.join(if n == 1 { format!("{plain}.png") } else { format!("{plain} {n}.png") })).find(|f| !f.exists()).unwrap()
}
