//! A test, not the app: renders one street that was written down (native/picture.mjs --keep), with the same tracing program,
//! but finding what each ray hits with the graphics card's own ray tracing hardware (or, with `--bvh`, as the browser does).
//! With `--cpu` it does without a card altogether.
//! With `--browser` in place of a folder it waits for a browser to hand a street over: native/picture.mjs does all that.
//!   street-render <folder | --browser> [--keep <folder>] [--cpu] [--w 1500] [--n 160] [--bvh] [--still] [--out <folder>]
use std::time::Instant;
use street_render::{cpu::Street, engine::{Engine, Parts}, finish, memory, say, words};

fn main() {
    let (mut dir, mut out, mut w, mut n, mut bvh, mut still, mut cpu) = (String::new(), String::new(), 1500u32, 160u32, false, false, false);
    let (mut browser, mut keep, mut h) = (false, String::new(), 0);
    let mut it = std::env::args().skip(1);
    while let Some(k) = it.next() {
        match k.as_str() {
            "--w" => w = it.next().unwrap().parse().unwrap(),
            "--n" => n = it.next().unwrap().parse().unwrap(),
            "--out" => out = it.next().unwrap(),
            "--bvh" => bvh = true,
            "--still" => still = true,
            "--cpu" => cpu = true,
            "--browser" => browser = true,
            "--keep" => keep = it.next().unwrap(),
            "--h" => h = it.next().unwrap().parse().unwrap(),
            _ => dir = k,
        }
    }
    if out.is_empty() {
        out = format!("{dir}/native.png");
    }
    let t0 = Instant::now();
    if h == 0 {
        h = (w as f32 * 2.0 / 3.0).round() as u32;
    }
    if cpu {
        let parts = if browser {
            let parts = street_render::browser::street(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../.."), w, h);
            if let (Parts::Given(all), false) = (&parts, keep.is_empty()) {
                std::fs::create_dir_all(&keep).unwrap();
                all.iter().for_each(|(name, b)| std::fs::write(format!("{keep}/{name}"), b).unwrap());
            }
            say!("{:7.2}s  street here   ({})", t0.elapsed().as_secs_f32(), memory::now());
            parts
        } else {
            Parts::Folder(dir)
        };
        return on_processor(parts, &out, w, h, n, still, t0);
    }
    let mut e = Engine::open(Parts::Folder(dir), bvh, w, h);

    // a few samples at each moment of the long exposure of people
    let t = Instant::now();
    let moments = if still || bvh { 1 } else { (e.scene["N"].as_u64().unwrap() as u32).min(n) };
    let per = n.div_ceil(moments);
    let base = e.objects.clone();
    for m in 0..moments {
        if m > 0 {
            let mut now = base.clone();
            for p in words(&e.parts.take(&format!("moment{m}.bin"))).chunks_exact(2) {
                now[p[0] as usize] = p[1];
            }
            e.place(now);
        }
        for _ in 0..per {
            e.sample();
        }
        e.wait();
        if m == 0 || (m + 1) % 10 == 0 {
            say!("         {} samples, {:.2}s", (m + 1) * per, t.elapsed().as_secs_f32());
        }
    }
    say!("{:7.2}s  traced {w} x {h}, {} samples: {:.2}s   ({})", t0.elapsed().as_secs_f32(), per * moments, t.elapsed().as_secs_f32(), memory::now());
    if let Some(r) = e.device.generate_allocator_report() {
        say!("         on the card: {} MB in use, {} MB set aside", r.total_allocated_bytes >> 20, r.total_reserved_bytes >> 20);
    }

    let (colour, guides) = e.picture();
    let sky = behind(&mut e.parts, &e.scene, &colour, w, h);
    let when = when(&e.scene);
    drop(e);
    last(&colour, &guides, &sky, w, h, &out, when, t0);
}

/// the sky was written down at one size: for another, every so many dots of it
fn behind(parts: &mut Parts, scene: &serde_json::Value, colour: &[u32], w: u32, h: u32) -> Vec<f32> {
    let all = (w * h) as usize;
    if let Some(about) = parts.maybe("sky.about") {
        let mut seen = match parts.maybe("sky.seen").filter(|s| s.len() == all * 16) {
            Some(s) => words(&s).into_iter().map(f32::from_bits).collect(),
            None => vec![f32::NAN; all * 4],
        };
        street_render::sky::Sky::read(&about).0.finish(&mut seen, w as usize, h as usize, |i| f32::from_bits(colour[3 * all + i]) >= 1.0);
        return seen;
    }
    let all = parts.words("sky.bin");
    let sw = scene["W"].as_u64().unwrap() as usize;
    let sh = all.len() / 4 / sw;
    (0..(w * h) as usize)
        .flat_map(|i| {
            let (x, y) = (i % w as usize * sw / w as usize, i / w as usize * sh / h as usize);
            let at = (y * sw + x) * 4;
            [0, 1, 2, 3].map(|k| f32::from_bits(all[at + k]))
        })
        .collect()
}

fn on_processor(parts: Parts, out: &str, w: u32, h: u32, n: u32, still: bool, t0: Instant) {
    let mut e = Street::open(parts, w, h, still);
    let t = Instant::now();
    e.sample(n);
    say!("{:7.2}s  traced {w} x {h}, {} samples: {:.2}s   ({})", t0.elapsed().as_secs_f32(), n, t.elapsed().as_secs_f32(), memory::now());
    let t = Instant::now();
    let colour = e.sheet(1).to_vec();
    let sky = behind(&mut e.parts, &e.scene, &colour, w, h);
    say!("{:7.2}s  sky: {:.2}s", t0.elapsed().as_secs_f32(), t.elapsed().as_secs_f32());
    last(&colour, e.sheet(24), &sky, w, h, out, when(&e.scene), t0);
}

fn when(scene: &serde_json::Value) -> finish::When {
    finish::When::named(scene["tod"].as_str())
}

#[allow(clippy::too_many_arguments)]
fn last(colour: &[u32], guides: &[u32], sky: &[f32], w: u32, h: u32, out: &str, when: finish::When, t0: Instant) {
    let t = Instant::now();
    let mut cleaner = finish::Denoiser::new().map_err(|e| say!("NO DENOISER: {e}")).ok();
    say!("         grain is cleaned on {}", cleaner.as_ref().map_or("nothing", |c| c.on));
    let how = finish::How { w: w as usize, h: h as usize, halfway: None, sky, what: finish::For::Good, held: None, when };
    let (rgb, exposure) = finish::picture(colour, guides, &how, cleaner.as_mut(), true);
    say!("         exposure {exposure:.3}");
    finish::save(out, w as usize, h as usize, &rgb);
    say!("{:7.2}s  finished and saved: {:.2}s   ({})", t0.elapsed().as_secs_f32(), t.elapsed().as_secs_f32(), memory::now());
    say!("total {:.1}s, most memory of its own {}", t0.elapsed().as_secs_f32(), memory::most());
}
