//! The renderer: one street on the graphics card, seen by a camera that can move, in a picture whose size can change.
use crate::{accel, memory, shader, words};
use serde_json::Value;
use std::collections::HashMap;
use std::time::Instant;
use wgpu::util::DeviceExt;

/// what a street is made of: files in a folder, or pieces that the browser's half of the app has just handed over
pub enum Parts {
    Folder(String),
    Given(HashMap<String, Vec<u8>>),
}

impl Parts {
    /// one of them, which a street handed over then no longer holds
    pub fn take(&mut self, f: &str) -> Vec<u8> {
        self.maybe(f).unwrap_or_else(|| panic!("the street has no {f}"))
    }
    /// the same as numbers
    pub fn words(&mut self, f: &str) -> Vec<u32> {
        let b = self.take(f);
        let mut o = memory::zeros(b.len().div_ceil(4) + 4); // Embree may read a little past the last corner
        o.truncate(b.len().div_ceil(4));
        bytemuck::cast_slice_mut::<u32, u8>(&mut o)[..b.len()].copy_from_slice(&b);
        o
    }
    pub fn maybe(&mut self, f: &str) -> Option<Vec<u8>> {
        match self {
            Parts::Folder(dir) => std::fs::read(format!("{dir}/{f}")).ok(),
            Parts::Given(l) => l.remove(f),
        }
    }
}

pub struct Engine {
    pub device: wgpu::Device,
    pub queue: wgpu::Queue,
    pub scene: Value,
    pub trees: Option<accel::Trees>,
    pub objects: Vec<u32>,
    pub parts: Parts,
    wgsl: String,
    settings: Vec<u8>,
    pipeline: wgpu::ComputePipeline,
    buffers: Vec<(u32, wgpu::Buffer)>,
    views: Vec<(u32, wgpu::TextureView)>,
    samplers: Vec<(u32, wgpu::Sampler)>,
    targets: Vec<(u32, wgpu::TextureFormat, u32)>, // sheets of the picture itself: where the program has them, and how many layers
    sheets: Vec<(u32, wgpu::Texture)>,
    group: Option<wgpu::BindGroup>,
    used: Vec<u32>,
    near: Option<Near>,
    pub far: wgpu::Buffer, // metres to what each pixel shows, top row first
    pub w: u32,
    pub h: u32,
    pub done: u32, // samples in the picture so far
}

/// finds how far off things are, for a camera that turns round what is under the pointer
struct Near {
    pipeline: wgpu::ComputePipeline,
    ask: wgpu::Buffer,
    out: wgpu::Buffer,
    back: wgpu::Buffer,
}
pub const NEAR: (u32, u32) = (96, 64);

impl Engine {
    pub fn open(mut parts: Parts, bvh: bool, w: u32, h: u32) -> Self {
        let t0 = Instant::now();
        let lap = |what: &str, since: Instant| {
            say!("{:7.2}s  {what}: {:.2}s   ({})", t0.elapsed().as_secs_f32(), since.elapsed().as_secs_f32(), memory::now());
        };
        let scene: Value = serde_json::from_slice(&parts.take("scene.json")).unwrap();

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
        say!("card: {} | {:?} | {} {}", info.name, info.backend, info.driver, info.driver_info);
        let has = adapter.features().contains(wgpu::Features::EXPERIMENTAL_RAY_QUERY);
        say!("ray tracing hardware open to us: {has}");
        let mut features = wgpu::Features::FLOAT32_FILTERABLE | wgpu::Features::TEXTURE_ADAPTER_SPECIFIC_FORMAT_FEATURES | wgpu::Features::CLEAR_TEXTURE;
        if !bvh {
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
        let wgsl = String::from_utf8(parts.maybe("program").unwrap_or_else(|| parts.take("tracer.wgsl"))).unwrap();
        let (mut half, mut settings, mut targets) = (0, vec![], vec![]);
        let (mut objects, mut materials, mut geometry) = (vec![], vec![], vec![]);
        let mut buffers: Vec<(u32, wgpu::Buffer)> = vec![];
        let mut views: Vec<(u32, wgpu::TextureView)> = vec![];
        let mut samplers: Vec<(u32, wgpu::Sampler)> = vec![];
        let list = scene["list"].as_array().unwrap();
        for it in list {
            let b = it["binding"].as_u64().unwrap() as u32;
            match it["kind"].as_str().unwrap() {
                "buffer" => {
                    if b == 3 && !bvh {
                        continue; // the browser's own search tree: the hardware has one of its own
                    }
                    let mut data = parts.take(it["file"].as_str().unwrap());
                    if b == 4 {
                        objects = words(&data);
                    } else if b == 5 {
                        materials = words(&data);
                    } else if b == 6 {
                        geometry = words(&data);
                    }
                    if b == 0 {
                        shader::settings(&mut data, w, h);
                        settings = data.clone();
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
                    if target {
                        targets.push((b, format, n("layers")));
                        continue;
                    }
                    let (tw, th) = (n("w"), n("h"));
                    let volume = it["volume"] == true || it["view"]["dimension"].as_str() == Some("3d") || shader::is_volume(&wgsl, b);
                    let size = wgpu::Extent3d { width: tw, height: th, depth_or_array_layers: n("layers") };
                    let d = wgpu::TextureDescriptor {
                        label: None,
                        size,
                        mip_level_count: 1,
                        sample_count: 1,
                        dimension: if volume { wgpu::TextureDimension::D3 } else { wgpu::TextureDimension::D2 },
                        format,
                        usage: wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::COPY_DST,
                        view_formats: &[],
                        texture_binding_view_dimension: None,
                    };
                    let tex = device.create_texture(&d);
                    {
                        // a large one comes a sheet at a time from a folder
                        let name = it["file"].as_str().unwrap();
                        let mut from: Box<dyn std::io::Read> = match &mut parts {
                            Parts::Folder(dir) => Box::new(std::fs::File::open(format!("{dir}/{name}")).unwrap()),
                            given => Box::new(std::io::Cursor::new(given.take(name))),
                        };
                        let px = format.block_copy_size(None).unwrap();
                        let layer = (tw * th * px) as usize;
                        let mut data = vec![0; layer]; // one sheet at a time, as they are large
                        for l in 0..n("layers") {
                            std::io::Read::read_exact(&mut from, &mut data).unwrap();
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
                }
            }
        }
        queue.submit([]);
        device.poll(wgpu::PollType::wait_indefinitely()).unwrap();
        lap("surfaces and shapes on the card", t);

        // ---- the hardware's search trees
        let t = Instant::now();
        if let Some(first) = parts.maybe("objects0.bin") {
            let first = words(&first);
            objects[..first.len()].copy_from_slice(&first);
        }
        let trees = (!bvh).then(|| {
            accel::Trees::new(&device, &queue, &wgsl, &scene, &geometry, &materials, &objects)
        });
        if let Some(s) = &trees {
            lap(&format!("search trees: {} shapes, {} triangles, {} things, {} MB", s.shapes, s.triangles, s.things, s.bytes >> 20), t);
        }

        // ---- the tracing program
        let t = Instant::now();
        let source = shader::with_mirrors(&if bvh { shader::as_is(&wgsl) } else { shader::with_hardware(&wgsl) });
        let source = shader::with_distance(&shader::with_choice(&source, shader::draws(&scene)));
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
        drop((geometry, materials));
        let used = shader::used(&wgsl);
        let near = trees.is_some().then(|| Near::new(&device));
        lap("program made", t);
        let far = distances(&device, 64);
        let mut e = Engine {
            far,
            device, queue, scene, trees, objects, wgsl, settings, pipeline, buffers, views, samplers, targets, used, near, w, h,
            parts,
            sheets: vec![],
            group: None,
            done: 0,
        };
        e.size(w, h);
        e
    }

    /// another size of picture, which starts afresh
    pub fn size(&mut self, w: u32, h: u32) {
        (self.w, self.h, self.done) = (w, h, 0);
        let at = |k: usize, v: f32, d: &mut Vec<u8>| d[k..k + 4].copy_from_slice(&v.to_le_bytes());
        at(8, (w.div_ceil(8) * 8) as f32, &mut self.settings);
        at(12, (h.div_ceil(8) * 8) as f32, &mut self.settings);
        self.sheets.clear();
        let mut mine = vec![];
        for &(b, format, layers) in &self.targets {
            let tex = self.device.create_texture(&wgpu::TextureDescriptor {
                label: None,
                size: wgpu::Extent3d { width: w, height: h, depth_or_array_layers: layers },
                mip_level_count: 1,
                sample_count: 1,
                dimension: wgpu::TextureDimension::D2,
                format,
                usage: wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::STORAGE_BINDING | wgpu::TextureUsages::COPY_SRC | wgpu::TextureUsages::COPY_DST,
                view_formats: &[],
                texture_binding_view_dimension: None,
            });
            mine.push((b, tex.create_view(&wgpu::TextureViewDescriptor {
                dimension: Some(if shader::is_array(&self.wgsl, b) { wgpu::TextureViewDimension::D2Array } else { wgpu::TextureViewDimension::D2 }),
                ..Default::default()
            })));
            self.sheets.push((b, tex));
        }
        let mut entries: Vec<wgpu::BindGroupEntry> = vec![];
        entries.extend(self.buffers.iter().map(|(b, r)| wgpu::BindGroupEntry { binding: *b, resource: r.as_entire_binding() }));
        entries.extend(self.views.iter().chain(&mine).map(|(b, r)| wgpu::BindGroupEntry { binding: *b, resource: wgpu::BindingResource::TextureView(r) }));
        entries.extend(self.samplers.iter().map(|(b, r)| wgpu::BindGroupEntry { binding: *b, resource: wgpu::BindingResource::Sampler(r) }));
        if let Some(s) = &self.trees {
            entries.push(wgpu::BindGroupEntry { binding: 3, resource: s.top.as_binding() });
        }
        if self.far.size() < (w * h * 4) as u64 {
            self.far = distances(&self.device, (w * h * 4) as u64);
        }
        entries.push(wgpu::BindGroupEntry { binding: 41, resource: self.far.as_entire_binding() });
        entries.retain(|e| self.used.contains(&e.binding) || e.binding >= 40);
        self.group = Some(self.device.create_bind_group(&wgpu::BindGroupDescriptor { label: None, layout: &self.pipeline.get_bind_group_layout(0), entries: &entries }));
        self.tell();
    }

    fn tell(&self) {
        let b = &self.buffers.iter().find(|b| b.0 == 0).unwrap().1;
        self.queue.write_buffer(b, 0, &self.settings);
    }

    /// where the camera stands and how it is turned, as three.js has it: a column for right, up, back and place. fov: degrees from top to bottom
    pub fn look(&mut self, world: &[f32; 16], fov: f32) {
        let t = (fov.to_radians() / 2.0).tan();
        self.settings[64..128].copy_from_slice(bytemuck::cast_slice(world));
        self.settings[128..132].copy_from_slice(&(t * self.w as f32 / self.h as f32).to_le_bytes());
        self.settings[148..152].copy_from_slice(&t.to_le_bytes());
        self.tell();
        self.afresh();
    }

    /// the camera the street was written down with
    pub fn first_camera(&self) -> ([f32; 16], f32) {
        let f = |i: usize| f32::from_le_bytes(self.settings[i..i + 4].try_into().unwrap());
        (std::array::from_fn(|i| f(64 + i * 4)), 2.0 * f(128 + 20).atan().to_degrees())
    }

    /// forgets the samples so far
    pub fn afresh(&mut self) {
        let mut e = self.device.create_command_encoder(&Default::default());
        for (_, t) in &self.sheets {
            e.clear_texture(t, &Default::default());
        }
        self.queue.submit([e.finish()]);
        self.done = 0;
    }

    /// one more sample for every pixel. Does not wait for it
    pub fn sample(&mut self) {
        let mut e = self.device.create_command_encoder(&Default::default());
        {
            let mut p = e.begin_compute_pass(&Default::default());
            p.set_pipeline(&self.pipeline);
            p.set_bind_group(0, &self.group, &[]);
            p.dispatch_workgroups(self.w.div_ceil(8), self.h.div_ceil(8), 1);
        }
        self.queue.submit([e.finish()]);
        self.done += 1;
    }

    /// other chances than last time, so that the grain differs from picture to picture
    pub fn stir(&mut self, n: u32) {
        self.settings[16..20].copy_from_slice(&n.to_le_bytes());
        self.tell();
    }

    /// one of the sheets the tracing program writes: 1 light, 24 what each pixel shows
    pub fn sheet(&self, binding: u32) -> &wgpu::Texture {
        &self.sheets.iter().find(|k| k.0 == binding).unwrap().1
    }

    /// right and up by half the picture, one metre ahead, and where the camera is
    pub fn eye(&self) -> [f32; 16] {
        let f = |i: usize| f32::from_le_bytes(self.settings[i..i + 4].try_into().unwrap());
        let m = |i: usize| f(64 + i * 4);
        let (x, y) = (f(128), f(148));
        [m(0) * x, m(1) * x, m(2) * x, 0.0, m(4) * y, m(5) * y, m(6) * y, 0.0, -m(8), -m(9), -m(10), 0.0, m(12), m(13), m(14), 0.0]
    }

    pub fn wait(&self) {
        self.device.poll(wgpu::PollType::wait_indefinitely()).unwrap();
    }

    /// puts things where they are now
    pub fn place(&mut self, objects: Vec<u32>) {
        self.objects = objects;
        let b = &self.buffers.iter().find(|b| b.0 == 4).unwrap().1;
        self.queue.write_buffer(b, 0, bytemuck::cast_slice(&self.objects));
        if let Some(s) = &mut self.trees {
            s.place(&self.device, &self.queue, &self.objects);
        }
    }

    /// light (4 sheets) and what each pixel shows (3 sheets), brought back from the card
    pub fn picture(&self) -> (Vec<u32>, Vec<u32>) {
        (self.back(1, 4), self.back(24, 3))
    }
    pub fn guides(&self) -> Vec<u32> {
        self.back(24, 3)
    }

    fn back(&self, binding: u32, layers: u32) -> Vec<u32> {
        let (w, h) = (self.w, self.h);
        let tex = &self.sheets.iter().find(|k| k.0 == binding).unwrap().1;
        let row = (w * 4).div_ceil(256) * 256;
        let buf = self.device.create_buffer(&wgpu::BufferDescriptor {
            label: None,
            size: (row * h * layers) as u64,
            usage: wgpu::BufferUsages::COPY_DST | wgpu::BufferUsages::MAP_READ,
            mapped_at_creation: false,
        });
        let mut e = self.device.create_command_encoder(&Default::default());
        e.copy_texture_to_buffer(
            tex.as_image_copy(),
            wgpu::TexelCopyBufferInfo { buffer: &buf, layout: wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(row), rows_per_image: Some(h) } },
            wgpu::Extent3d { width: w, height: h, depth_or_array_layers: layers },
        );
        self.queue.submit([e.finish()]);
        buf.slice(..).map_async(wgpu::MapMode::Read, |r| r.unwrap());
        self.wait();
        let all = buf.slice(..).get_mapped_range().unwrap();
        let mut o = vec![0u32; (w * h * layers) as usize];
        for (to, from) in o.chunks_exact_mut(w as usize).zip(all.chunks_exact(row as usize)) {
            bytemuck::cast_slice_mut::<u32, u8>(to).copy_from_slice(&from[..w as usize * 4]);
        }
        o
    }

    /// metres to the nearest thing, on a coarse grid over the picture, top row first. Nothing there: a negative number
    pub fn depths(&self) -> Vec<f32> {
        let (Some(n), Some(s)) = (&self.near, &self.trees) else { return vec![] };
        let ask = self.eye();
        self.queue.write_buffer(&n.ask, 0, bytemuck::cast_slice(&ask));
        let group = self.device.create_bind_group(&wgpu::BindGroupDescriptor {
            label: None,
            layout: &n.pipeline.get_bind_group_layout(0),
            entries: &[
                wgpu::BindGroupEntry { binding: 0, resource: n.ask.as_entire_binding() },
                wgpu::BindGroupEntry { binding: 1, resource: s.top.as_binding() },
                wgpu::BindGroupEntry { binding: 2, resource: n.out.as_entire_binding() },
            ],
        });
        let mut e = self.device.create_command_encoder(&Default::default());
        {
            let mut p = e.begin_compute_pass(&Default::default());
            p.set_pipeline(&n.pipeline);
            p.set_bind_group(0, &group, &[]);
            p.dispatch_workgroups(NEAR.0 / 8, NEAR.1 / 8, 1);
        }
        e.copy_buffer_to_buffer(&n.out, 0, &n.back, 0, n.out.size());
        self.queue.submit([e.finish()]);
        n.back.slice(..).map_async(wgpu::MapMode::Read, |r| r.unwrap());
        self.wait();
        let o = bytemuck::cast_slice(&n.back.slice(..).get_mapped_range().unwrap()).to_vec();
        n.back.unmap();
        o
    }
}

fn distances(device: &wgpu::Device, size: u64) -> wgpu::Buffer {
    device.create_buffer(&wgpu::BufferDescriptor { label: None, size, usage: wgpu::BufferUsages::STORAGE | wgpu::BufferUsages::COPY_SRC, mapped_at_creation: false })
}

impl Near {
    fn new(device: &wgpu::Device) -> Self {
        let source = "enable wgpu_ray_query;
struct Ask { x: vec4f, y: vec4f, z: vec4f, at: vec4f }
@group(0) @binding(0) var<uniform> ask: Ask;
@group(0) @binding(1) var tree: acceleration_structure;
@group(0) @binding(2) var<storage, read_write> out: array<f32>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
    let u = (vec2f(id.xy) + .5) / vec2f(96., 64.) * 2. - 1.;
    var q: ray_query;
    rayQueryInitialize(&q, tree, RayDesc(1u, 0xffu, .05, 4000., ask.at.xyz, normalize(ask.z.xyz + ask.x.xyz * u.x - ask.y.xyz * u.y)));
    while (rayQueryProceed(&q)) {}
    let hit = rayQueryGetCommittedIntersection(&q);
    out[id.y * 96u + id.x] = select(hit.t, -1., hit.kind == RAY_QUERY_INTERSECTION_NONE);
}";
        let module = device.create_shader_module(wgpu::ShaderModuleDescriptor { label: None, source: wgpu::ShaderSource::Wgsl(source.into()) });
        let pipeline = device.create_compute_pipeline(&wgpu::ComputePipelineDescriptor {
            label: None,
            layout: None,
            module: &module,
            entry_point: Some("main"),
            compilation_options: Default::default(),
            cache: None,
        });
        let buffer = |size: u64, usage| device.create_buffer(&wgpu::BufferDescriptor { label: None, size, usage, mapped_at_creation: false });
        let size = (NEAR.0 * NEAR.1 * 4) as u64;
        Near {
            pipeline,
            ask: buffer(64, wgpu::BufferUsages::UNIFORM | wgpu::BufferUsages::COPY_DST),
            out: buffer(size, wgpu::BufferUsages::STORAGE | wgpu::BufferUsages::COPY_SRC),
            back: buffer(size, wgpu::BufferUsages::MAP_READ | wgpu::BufferUsages::COPY_DST),
        }
    }
}
