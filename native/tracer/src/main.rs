//! A test, not the app: renders one street that native/capture wrote down from the browser, with the same tracing program,
//! but finding what each ray hits with the graphics card's own ray tracing hardware (or, with `--bvh`, as the browser does).
//!   street-render <folder> [--w 1500] [--n 160] [--bvh] [--still] [--out <folder>]
use std::time::Instant;
use street_render::{engine::{Engine, Parts}, finish, memory, words};

fn main() {
    let (mut dir, mut out, mut w, mut n, mut bvh, mut still) = (String::new(), String::new(), 1500u32, 160u32, false, false);
    let mut it = std::env::args().skip(1);
    while let Some(k) = it.next() {
        match k.as_str() {
            "--w" => w = it.next().unwrap().parse().unwrap(),
            "--n" => n = it.next().unwrap().parse().unwrap(),
            "--out" => out = it.next().unwrap(),
            "--bvh" => bvh = true,
            "--still" => still = true,
            _ => dir = k,
        }
    }
    if out.is_empty() {
        out = dir.clone();
    }
    let t0 = Instant::now();
    let h = (w as f32 * 2.0 / 3.0).round() as u32;
    let mut e = Engine::open(Parts::Folder(dir), bvh, w, h);

    // a few samples at each moment of the long exposure of people
    let t = Instant::now();
    let moments = if still || bvh { 1 } else { (e.scene["N"].as_u64().unwrap() as u32).min(n) };
    let per = n.div_ceil(moments);
    let base = e.objects.clone();
    let mut halfway = vec![]; // the guides as they are with half the samples: what still differs at the end is grain
    for m in 0..moments {
        if m > 0 {
            let mut now = base.clone();
            for p in words(&e.parts.take(&format!("moment{m}.bin"))).chunks_exact(2) {
                now[p[0] as usize] = p[1];
            }
            e.place(now);
        }
        for k in 0..per {
            if m * per + k == per * moments / 2 {
                halfway = e.guides();
            }
            e.sample();
        }
        e.wait();
        if m == 0 || (m + 1) % 10 == 0 {
            println!("         {} samples, {:.2}s", (m + 1) * per, t.elapsed().as_secs_f32());
        }
    }
    println!("{:7.2}s  traced {w} x {h}, {} samples: {:.2}s   ({})", t0.elapsed().as_secs_f32(), per * moments, t.elapsed().as_secs_f32(), memory::now());
    if let Some(r) = e.device.generate_allocator_report() {
        println!("         on the card: {} MB in use, {} MB set aside", r.total_allocated_bytes >> 20, r.total_reserved_bytes >> 20);
    }

    let t = Instant::now();
    let (colour, guides) = e.picture();
    // the sky was written down at one size: for another, every so many dots of it
    let all = words(&e.parts.take("sky.bin"));
    let sw = e.scene["W"].as_u64().unwrap() as usize;
    let sh = all.len() / 4 / sw;
    let sky: Vec<f32> = (0..(w * h) as usize)
        .flat_map(|i| {
            let (x, y) = (i % w as usize * sw / w as usize, i / w as usize * sh / h as usize);
            let at = (y * sw + x) * 4;
            [0, 1, 2, 3].map(|k| f32::from_bits(all[at + k]))
        })
        .collect();
    drop(e);
    let mut cleaner = finish::Denoiser::new().map_err(|e| println!("NO DENOISER: {e}")).ok();
    println!("         grain is cleaned on {}", cleaner.as_ref().map_or("nothing", |c| c.on));
    let how = finish::How { w: w as usize, h: h as usize, halfway: Some(&halfway), sky: &sky, what: finish::For::Good, held: None };
    let (rgb, exposure) = finish::picture(&colour, &guides, &how, cleaner.as_mut(), true);
    println!("         exposure {exposure:.3}");
    finish::save(&format!("{out}/native.png"), w as usize, h as usize, &rgb);
    println!("{:7.2}s  finished and saved: {:.2}s   ({})", t0.elapsed().as_secs_f32(), t.elapsed().as_secs_f32(), memory::now());
    println!("total {:.1}s, most memory of its own {}", t0.elapsed().as_secs_f32(), memory::most());
}
