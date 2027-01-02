//! A test, not an app: renders one street that native/capture wrote down from the browser, with the same tracing program,
//! but finding what each ray hits with the graphics card's own ray tracing hardware (or, with `--bvh`, as the browser does).
//!   street-render <folder> [--w 1500] [--n 160] [--bvh] [--still] [--live] [--out <folder>]
mod accel;
mod finish;
mod memory;
mod shader;

use serde_json::Value;
use std::time::Instant;
use wgpu::util::DeviceExt;

pub fn words(b: &[u8]) -> Vec<u32> {
    b.chunks_exact(4).map(|c| u32::from_le_bytes(c.try_into().unwrap())).collect()
}

struct Args {
    dir: String,
    out: String,
    w: u32,
    n: u32,
    bvh: bool,
    still: bool,
    live: bool,
}

fn args() -> Args {
    let mut a = Args { dir: String::new(), out: String::new(), w: 1500, n: 160, bvh: false, still: false, live: false };
    let mut it = std::env::args().skip(1);
    while let Some(k) = it.next() {
        match k.as_str() {
            "--w" => a.w = it.next().unwrap().parse().unwrap(),
            "--n" => a.n = it.next().unwrap().parse().unwrap(),
            "--out" => a.out = it.next().unwrap(),
            "--bvh" => a.bvh = true,
            "--still" => a.still = true,
            "--live" => a.live = true,
            _ => a.dir = k,
        }
    }
    if a.out.is_empty() {
        a.out = a.dir.clone();
    }
    a
}

fn main() {
    let a = args();
    let t0 = Instant::now();
    let lap = |what: &str, since: Instant| {
        println!("{:7.2}s  {what}: {:.2}s   ({})", t0.elapsed().as_secs_f32(), since.elapsed().as_secs_f32(), memory::now());
    };
    let read = |f: &str| std::fs::read(format!("{}/{f}", a.dir)).unwrap_or_else(|e| panic!("{f}: {e}"));
    let scene: Value = serde_json::from_slice(&read("scene.json")).unwrap();
    let (w, h) = (a.w, (a.w as f32 * 2.0 / 3.0).round() as u32);

    // ---- the card
    let t = Instant::now();
    let mut desc = wgpu::InstanceDescriptor::new_without_display_handle();
    desc.backends = wgpu::Backends::from_env().unwrap_or(wgpu::Backends::VULKAN);
    desc.flags = wgpu::InstanceFlags::empty();
    let instance = wgpu::Instance::new(desc);
    let adapter = pollster::block_on(instance.request_adapter(&wgpu::RequestAdapterOptions {
        power_preference: wgpu::PowerPreference::HighPerformance,
        ..Default::default()
    }))
    .expect("no graphics card");
    let info = adapter.get_info();
    println!("card: {} | {:?} | {} {}", info.name, info.backend, info.driver, info.driver_info);
    let has = adapter.features().contains(wgpu::Features::EXPERIMENTAL_RAY_QUERY);
    println!("ray tracing hardware open to us: {has}");
    let mut features = wgpu::Features::FLOAT32_FILTERABLE | wgpu::Features::TEXTURE_ADAPTER_SPECIFIC_FORMAT_FEATURES;
    if !a.bvh {
        features |= wgpu::Features::EXPERIMENTAL_RAY_QUERY;
    }
    let (device, queue) = pollster::block_on(adapter.request_device(&wgpu::DeviceDescriptor {
        label: None,
        required_features: features,
        required_limits: adapter.limits(),
        // Safety: a test of exactly these features, on a scene of our own
        experimental_features: unsafe { wgpu::ExperimentalFeatures::enabled() },
        memory_hints: wgpu::MemoryHints::MemoryUsage,
        ..Default::default()
    }))
    .expect("device");
    lap("card opened", t);

    // ---- surfaces and shapes, just as the browser handed them over
    let t = Instant::now();
    let wgsl = String::from_utf8(read("tracer.wgsl")).unwrap();
    let mut half = 0;
    let mut buffers: Vec<(u32, wgpu::Buffer)> = vec![];
    let mut views: Vec<(u32, wgpu::TextureView)> = vec![];
    let mut samplers: Vec<(u32, wgpu::Sampler)> = vec![];
    let mut keep: Vec<(u32, wgpu::Texture)> = vec![];
    let list = scene["list"].as_array().unwrap();
    for it in list {
        let b = it["binding"].as_u64().unwrap() as u32;
        match it["kind"].as_str().unwrap() {
            "buffer" => {
                if b == 3 && !a.bvh {
                    continue; // the browser's own search tree: the hardware has one of its own
                }
                let mut data = read(it["file"].as_str().unwrap());
                if b == 0 {
                    shader::settings(&mut data, w, h);
                }
                if data.len() as u64 > adapter.limits().max_storage_buffer_binding_size {
                    half = data.len() / 8 * 4;
                    buffers.push((40, device.create_buffer_init(&wgpu::util::BufferInitDescriptor { label: None, contents: &data[half..], usage: wgpu::BufferUsages::STORAGE })));
                    data.truncate(half);
                }
                let usage = if b == 0 { wgpu::BufferUsages::UNIFORM } else { wgpu::BufferUsages::STORAGE };
                buffers.push((b, device.create_buffer_init(&wgpu::util::BufferInitDescriptor {
                    label: None,
                    contents: &data,
                    usage: usage | wgpu::BufferUsages::COPY_DST,
                })));
            }
            "sampler" => {
                let d = &it["d"];
                let wrap = |k: &str| match d[k].as_str() {
                    Some("repeat") => wgpu::AddressMode::Repeat,
                    Some("mirror-repeat") => wgpu::AddressMode::MirrorRepeat,
                    _ => wgpu::AddressMode::ClampToEdge,
                };
                let filter = |k: &str| if d[k].as_str() == Some("linear") { wgpu::FilterMode::Linear } else { wgpu::FilterMode::Nearest };
                samplers.push((b, device.create_sampler(&wgpu::SamplerDescriptor {
                    address_mode_u: wrap("addressModeU"),
                    address_mode_v: wrap("addressModeV"),
                    address_mode_w: wrap("addressModeW"),
                    mag_filter: filter("magFilter"),
                    min_filter: filter("minFilter"),
                    ..Default::default()
                })));
            }
            _ => {
                let n = |k: &str| it[k].as_u64().unwrap() as u32;
                let target = it["file"].is_null();
                let format = shader::format(it["format"].as_str().unwrap());
                let (tw, th) = if target { (w, h) } else { (n("w"), n("h")) };
                let volume = it["view"]["dimension"].as_str() == Some("3d") || shader::is_volume(&wgsl, b);
                let size = wgpu::Extent3d { width: tw, height: th, depth_or_array_layers: n("layers") };
                let d = wgpu::TextureDescriptor {
                    label: None,
                    size,
                    mip_level_count: 1,
                    sample_count: 1,
                    dimension: if volume { wgpu::TextureDimension::D3 } else { wgpu::TextureDimension::D2 },
                    format,
                    usage: if target {
                        wgpu::TextureUsages::STORAGE_BINDING | wgpu::TextureUsages::COPY_SRC
                    } else {
                        wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::COPY_DST
                    },
                    view_formats: &[],
                    texture_binding_view_dimension: None,
                };
                let tex = device.create_texture(&d);
                if !target {
                    let mut file = std::fs::File::open(format!("{}/{}", a.dir, it["file"].as_str().unwrap())).unwrap();
                    let px = format.block_copy_size(None).unwrap();
                    let layer = (tw * th * px) as usize;
                    let mut data = vec![0; layer]; // one sheet at a time, as they are large
                    for l in 0..n("layers") {
                        std::io::Read::read_exact(&mut file, &mut data).unwrap();
                        queue.write_texture(
                            wgpu::TexelCopyTextureInfo { texture: &tex, mip_level: 0, origin: wgpu::Origin3d { x: 0, y: 0, z: l }, aspect: wgpu::TextureAspect::All },
                            &data,
                            wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(tw * px), rows_per_image: Some(th) },
                            wgpu::Extent3d { width: tw, height: th, depth_or_array_layers: 1 },
                        );
                        if layer > 1 << 24 {
                            queue.submit([]);
                            device.poll(wgpu::PollType::wait_indefinitely()).unwrap();
                        }
                    }
                }
                let array = shader::is_array(&wgsl, b);
                views.push((b, tex.create_view(&wgpu::TextureViewDescriptor {
                    dimension: Some(if volume { wgpu::TextureViewDimension::D3 } else if array { wgpu::TextureViewDimension::D2Array } else { wgpu::TextureViewDimension::D2 }),
                    ..Default::default()
                })));
                keep.push((b, tex));
            }
        }
    }
    queue.submit([]);
    device.poll(wgpu::PollType::wait_indefinitely()).unwrap();
    lap("surfaces and shapes on the card", t);

    // ---- the hardware's search trees
    let t = Instant::now();
    let mut objects = words(&read("b0_4.bin"));
    let first = words(&read("objects0.bin"));
    objects[..first.len()].copy_from_slice(&first);
    let mut trees = (!a.bvh).then(|| {
        let geometry = words(&read("b0_6.bin"));
        let materials = words(&read("b0_5.bin"));
        accel::Trees::new(&device, &queue, &wgsl, &scene, &geometry, &materials, &objects)
    });
    if let Some(s) = &trees {
        lap(&format!("search trees: {} shapes, {} triangles, {} things, {} MB", s.shapes, s.triangles, s.things, s.bytes >> 20), t);
    }

    // ---- the tracing program
    let t = Instant::now();
    let source = if a.bvh { shader::as_is(&wgsl) } else { shader::with_hardware(&wgsl) };
    let source = if half > 0 { shader::in_halves(&source, half / 4) } else { source };
    let module = device.create_shader_module(wgpu::ShaderModuleDescriptor { label: None, source: wgpu::ShaderSource::Wgsl(source.into()) });
    let pipeline = device.create_compute_pipeline(&wgpu::ComputePipelineDescriptor {
        label: None,
        layout: None,
        module: &module,
        entry_point: Some("main"),
        compilation_options: Default::default(),
        cache: None,
    });
    let mut entries: Vec<wgpu::BindGroupEntry> = vec![];
    entries.extend(buffers.iter().map(|(b, r)| wgpu::BindGroupEntry { binding: *b, resource: r.as_entire_binding() }));
    entries.extend(views.iter().map(|(b, r)| wgpu::BindGroupEntry { binding: *b, resource: wgpu::BindingResource::TextureView(r) }));
    entries.extend(samplers.iter().map(|(b, r)| wgpu::BindGroupEntry { binding: *b, resource: wgpu::BindingResource::Sampler(r) }));
    if let Some(s) = &trees {
        entries.push(wgpu::BindGroupEntry { binding: 3, resource: s.top.as_binding() });
    }
    let used = shader::used(&wgsl);
    entries.retain(|e| used.contains(&e.binding) || e.binding == 40);
    let group = device.create_bind_group(&wgpu::BindGroupDescriptor { label: None, layout: &pipeline.get_bind_group_layout(0), entries: &entries });
    lap("program made", t);

    // ---- brings a sheet of the picture back from the card
    let back = |binding: u32, layers: u32| -> Vec<u32> {
        let tex = &keep.iter().find(|k| k.0 == binding).unwrap().1;
        let row = (w * 4).div_ceil(256) * 256;
        let buf = device.create_buffer(&wgpu::BufferDescriptor {
            label: None,
            size: (row * h * layers) as u64,
            usage: wgpu::BufferUsages::COPY_DST | wgpu::BufferUsages::MAP_READ,
            mapped_at_creation: false,
        });
        let mut e = device.create_command_encoder(&Default::default());
        e.copy_texture_to_buffer(
            tex.as_image_copy(),
            wgpu::TexelCopyBufferInfo { buffer: &buf, layout: wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(row), rows_per_image: Some(h) } },
            wgpu::Extent3d { width: w, height: h, depth_or_array_layers: layers },
        );
        queue.submit([e.finish()]);
        buf.slice(..).map_async(wgpu::MapMode::Read, |r| r.unwrap());
        device.poll(wgpu::PollType::wait_indefinitely()).unwrap();
        let all = buf.slice(..).get_mapped_range().unwrap().to_vec();
        all.chunks_exact(row as usize).flat_map(|r| words(&r[..w as usize * 4])).collect()
    };

    // the sky was written down at one size: for a smaller picture, every so many dots of it
    let all = words(&read("sky.bin"));
    let sw = scene["W"].as_u64().unwrap() as usize;
    let sh = all.len() / 4 / sw;
    let sky: Vec<f32> = (0..(w * h) as usize)
        .flat_map(|i| {
            let (x, y) = (i % w as usize * sw / w as usize, i / w as usize * sh / h as usize);
            let at = (y * sw + x) * 4;
            [0, 1, 2, 3].map(|k| f32::from_bits(all[at + k]))
        })
        .collect();
    let sample = || {
        let mut e = device.create_command_encoder(&Default::default());
        {
            let mut p = e.begin_compute_pass(&Default::default());
            p.set_pipeline(&pipeline);
            p.set_bind_group(0, &group, &[]);
            p.dispatch_workgroups(w.div_ceil(8), h.div_ceil(8), 1);
        }
        queue.submit([e.finish()]);
    };

    // ---- what a live view would show: how soon a picture is there, and how good it is, with 1, 4 and 16 samples
    if a.live {
        let mut done = 0;
        for n in [1, 4, 16] {
            let t = Instant::now();
            let more = n - done;
            while done < n {
                sample();
                done += 1;
            }
            device.poll(wgpu::PollType::wait_indefinitely()).unwrap();
            let each = t.elapsed().as_secs_f32() * 1000.0 / more as f32;
            println!("live, {n} samples: {each:.1} ms each");
            let (colour, guides) = (back(1, 4), back(24, 3));
            finish::save(&a.out, &format!("live-{n}"), w as usize, h as usize, &colour, &guides, &guides, &sky);
        }
        if let Some(s) = &mut trees {
            let t = Instant::now();
            s.place(&device, &queue, &objects);
            device.poll(wgpu::PollType::wait_indefinitely()).unwrap();
            println!("placing everything again, as when something is moved: {:.1} ms", t.elapsed().as_secs_f32() * 1000.0);
        }
        return;
    }

    // ---- tracing: a few samples at each moment of the long exposure of people
    let t = Instant::now();
    let moments = if a.still { 1 } else { (scene["N"].as_u64().unwrap() as u32).min(a.n) };
    let per = a.n.div_ceil(moments);
    let objects_on_card = &buffers.iter().find(|b| b.0 == 4).unwrap().1;
    let mut moving = 0.0;
    let mut halfway = vec![]; // the guides as they are with half the samples: what still differs at the end is grain
    let base = objects.clone();
    for m in 0..moments {
        let t1 = Instant::now();
        if m > 0 {
            let moved = words(&read(&format!("moment{m}.bin")));
            objects.copy_from_slice(&base);
            for p in moved.chunks_exact(2) {
                objects[p[0] as usize] = p[1];
            }
            queue.write_buffer(objects_on_card, 0, bytemuck::cast_slice(&objects));
            if let Some(s) = &mut trees {
                s.place(&device, &queue, &objects);
            } else if a.bvh {
                println!("--bvh draws everybody where they are at the first moment");
                queue.write_buffer(objects_on_card, 0, bytemuck::cast_slice(&base));
            }
        }
        moving += t1.elapsed().as_secs_f32();
        for k in 0..per {
            if m * per + k == per * moments / 2 {
                halfway = back(24, 3);
            }
            sample();
        }
        device.poll(wgpu::PollType::wait_indefinitely()).unwrap();
        if m == 0 || (m + 1) % 10 == 0 {
            println!("         {} samples, {:.2}s", (m + 1) * per, t.elapsed().as_secs_f32());
        }
    }
    lap(&format!("traced {w} x {h}, {} samples ({moving:.2}s of it moving people)", per * moments), t);
    if let Some(r) = device.generate_allocator_report() {
        println!("         on the card: {} MB in use, {} MB set aside", r.total_allocated_bytes >> 20, r.total_reserved_bytes >> 20);
    }

    // ---- bring it back
    let t = Instant::now();
    let (colour, guides) = (back(1, 4), back(24, 3));
    drop((group, buffers, views, keep, trees));
    device.poll(wgpu::PollType::wait_indefinitely()).unwrap();
    finish::save(&a.out, "native", w as usize, h as usize, &colour, &halfway, &guides, &sky);
    lap("finished and saved", t);
    println!("total {:.1}s, most memory of its own {}", t0.elapsed().as_secs_f32(), memory::most());
}
