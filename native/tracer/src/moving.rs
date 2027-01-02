//! The live picture, made on the card: see moving.wgsl. Each picture is one sample a pixel, joined with the ones before it.
use crate::engine::Engine;
use crate::finish::{self, Rgb, When};
use wgpu::*;

const PASSES: [(&str, &[u32]); 6] = [
    ("gather", &[0, 1, 2, 3, 4, 5, 6, 7]),
    ("together", &[0, 5, 6, 8, 9, 10, 11, 12]),
    ("calm", &[0, 5, 6, 8]),
    ("finish", &[0, 6, 7, 8, 13, 14]),
    ("shrink", &[0, 14, 15]),
    ("develop", &[0, 14, 16, 17]),
];
const CALM: u32 = 4; // passes of smoothing
const LONGEST: f32 = 24.0; // pictures before this one that still count

pub struct Moving {
    passes: Vec<ComputePipeline>,
    round: TextureView,
    say: Vec<Buffer>,           // one for each pass of smoothing, the first also for everything else
    each: Vec<(u32, Buffer)>,   // what every pixel has, by its place in the program
    pairs: Vec<[Buffer; 2]>,    // and what is kept from one picture to the next
    cells: [Buffer; 2],         // a small version, and where it is read
    tone: Buffer,
    out: [Buffer; 2],
    room: u64, // pixels there is room for
    turn: usize,
    was: Option<([f32; 16], u32, u32)>, // the camera and size of the picture before
    pub exposure: Option<f32>,
    frame: u32,
}

impl Moving {
    /// round: the sky all round, four numbers a dot, lowest row first
    pub fn new(e: &Engine, round: &[f32]) -> Self {
        let d = &e.device;
        let module = d.create_shader_module(ShaderModuleDescriptor { label: None, source: ShaderSource::Wgsl(include_str!("moving.wgsl").into()) });
        let passes = PASSES
            .iter()
            .map(|(name, _)| {
                d.create_compute_pipeline(&ComputePipelineDescriptor { label: Some(name), layout: None, module: &module, entry_point: Some(name), compilation_options: Default::default(), cache: None })
            })
            .collect();
        let w = (round.len() as f32 / 2.0).sqrt() as u32;
        let size = Extent3d { width: w, height: w / 2, depth_or_array_layers: 1 };
        let sky = d.create_texture(&TextureDescriptor {
            label: None,
            size,
            mip_level_count: 1,
            sample_count: 1,
            dimension: TextureDimension::D2,
            format: TextureFormat::Rgba16Float,
            usage: TextureUsages::TEXTURE_BINDING | TextureUsages::COPY_DST,
            view_formats: &[],
            texture_binding_view_dimension: None,
        });
        let small: Vec<half::f16> = round.iter().map(|v| half::f16::from_f32(*v)).collect();
        // Safety: two bytes each, with nothing between them
        let bytes = unsafe { std::slice::from_raw_parts(small.as_ptr().cast::<u8>(), small.len() * 2) };
        e.queue.write_texture(sky.as_image_copy(), bytes, TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(w * 8), rows_per_image: None }, size);
        let none = || buffer(d, 64, BufferUsages::STORAGE);
        Moving {
            passes,
            round: sky.create_view(&Default::default()),
            say: (0..CALM).map(|_| buffer(d, 192, BufferUsages::UNIFORM | BufferUsages::COPY_DST)).collect(),
            each: vec![],
            pairs: vec![],
            cells: [none(), none()],
            tone: none(),
            out: [none(), none()],
            room: 0,
            turn: 0,
            was: None,
            exposure: None,
            frame: 0,
        }
    }

    fn make_room(&mut self, d: &Device, n: u64) {
        if n <= self.room {
            return;
        }
        self.room = n;
        self.was = None;
        let store = BufferUsages::STORAGE;
        self.each = [5, 6, 7, 8].map(|k| (k, buffer(d, n * 16, store))).into();
        self.pairs = (0..3).map(|_| [buffer(d, n * 16, store), buffer(d, n * 16, store)]).collect();
        let read = BufferUsages::MAP_READ | BufferUsages::COPY_DST;
        let cells = 800 * 800 * 32;
        self.cells = [buffer(d, cells, store | BufferUsages::COPY_SRC), buffer(d, cells, read)];
        self.tone = buffer(d, cells, store | BufferUsages::COPY_DST);
        self.out = [buffer(d, n * 4, store | BufferUsages::COPY_SRC), buffer(d, n * 4, read)];
    }

    /// Takes what the engine has traced and gives a finished picture, four bytes a pixel. keep: this one counts for the next ones too.
    /// With keep off, the same past is used again, as for a picture that stands still and gathers samples of its own
    pub fn picture(&mut self, e: &Engine, keep: bool) -> Vec<u8> {
        let (w, h) = (e.w, e.h);
        self.make_room(&e.device, w as u64 * h as u64);
        let cell = (w as f32 / 360.0).round().max(1.0) as u32;
        let (sw, sh) = (w.div_ceil(cell), h.div_ceil(cell));
        let when = When::named(e.scene["tod"].as_str());
        let (glare, top) = when.glare();
        let eye = e.eye();
        let (eye_was, ww, hw) = self.was.unwrap_or((eye, w, h));
        let say = |step: u32, exposure: f32, mean: f32| -> Vec<u8> {
            let mut b: Vec<u8> = bytemuck::cast_slice(&[eye, eye_was]).to_vec();
            for n in [w, h, ww, hw, sw, sh, cell, step] {
                b.extend(n.to_le_bytes());
            }
            b.extend((e.done as f32).to_le_bytes());
            b.extend(LONGEST.to_le_bytes());
            b.extend((self.was.is_some() as u32).to_le_bytes());
            for v in [exposure, mean, when.local(), glare, when as u32 as f32] {
                b.extend(v.to_le_bytes());
            }
            b
        };
        for (i, s) in self.say.iter().enumerate() {
            e.queue.write_buffer(s, 0, &say(i as u32, 1.0, 0.0));
        }
        let array = TextureViewDescriptor { dimension: Some(TextureViewDimension::D2Array), ..Default::default() };
        let (light, guide) = (e.sheet(1).create_view(&array), e.sheet(24).create_view(&array));
        let group = |pass: usize, step: usize| {
            let entries: Vec<BindGroupEntry> = PASSES[pass]
                .1
                .iter()
                .map(|&b| BindGroupEntry {
                    binding: b,
                    resource: match b {
                        0 => self.say[step].as_entire_binding(),
                        1 => BindingResource::TextureView(&light),
                        2 => BindingResource::TextureView(&guide),
                        3 => BindingResource::TextureView(&self.round),
                        4 => e.far.as_entire_binding(),
                        5..=8 => self.each[b as usize - 5].1.as_entire_binding(),
                        9..=14 => self.pairs[(b as usize - 9) / 2][(b as usize - 9) % 2 ^ self.turn].as_entire_binding(),
                        15 => self.cells[0].as_entire_binding(),
                        16 => self.tone.as_entire_binding(),
                        _ => self.out[0].as_entire_binding(),
                    },
                })
                .collect();
            e.device.create_bind_group(&BindGroupDescriptor { label: None, layout: &self.passes[pass].get_bind_group_layout(0), entries: &entries })
        };
        let run = |c: &mut CommandEncoder, pass: usize, step: usize, w: u32, h: u32| {
            let g = group(pass, step);
            let mut p = c.begin_compute_pass(&Default::default());
            p.set_pipeline(&self.passes[pass]);
            p.set_bind_group(0, &g, &[]);
            p.dispatch_workgroups(w.div_ceil(8), h.div_ceil(8), 1);
        };
        let mut c = e.device.create_command_encoder(&Default::default());
        run(&mut c, 0, 0, w, h);
        run(&mut c, 1, 0, w, h);
        for s in 0..CALM as usize {
            run(&mut c, 2, s, w, h);
        }
        run(&mut c, 3, 0, w, h);
        run(&mut c, 4, 0, sw, sh);
        let n = (sw * sh) as usize;
        c.copy_buffer_to_buffer(&self.cells[0], 0, &self.cells[1], 0, n as u64 * 32);
        e.queue.submit([c.finish()]);

        // how bright it should be, and the glare, are worked out from the small version
        let small: Vec<[f32; 8]> = read(e, &self.cells[1], n as u64 * 32, |b| bytemuck::cast_slice(b).to_vec());
        let key = (small.iter().map(|c| c[4] as f64).sum::<f64>() / n as f64).exp() as f32;
        let mut l: Vec<f32> = small.iter().map(|c| c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722).collect();
        let exposure = when.exposure(key, &mut l, self.exposure);
        let (a, mean) = finish::local(&small.iter().map(|c| c[3]).collect::<Vec<_>>(), sw as usize, sh as usize);
        let px: Vec<Rgb> = small.iter().map(|c| [c[0], c[1], c[2]]).collect();
        let (u, uw, uh) = finish::scattered(&px, sw as usize, sh as usize, top);
        let tone: Vec<[f32; 8]> = (0..n)
            .map(|i| {
                let q = finish::tap(&u, uw, uh, ((i % sw as usize) as f32 + 0.5) / sw as f32, ((i / sw as usize) as f32 + 0.5) / sh as f32);
                [a[i][0], a[i][1], 0.0, 0.0, q[0], q[1], q[2], 0.0]
            })
            .collect();
        e.queue.write_buffer(&self.tone, 0, bytemuck::cast_slice(&tone));
        e.queue.write_buffer(&self.say[0], 0, &say(0, exposure, mean));
        let mut c = e.device.create_command_encoder(&Default::default());
        run(&mut c, 5, 0, w, h);
        let size = w as u64 * h as u64 * 4;
        c.copy_buffer_to_buffer(&self.out[0], 0, &self.out[1], 0, size);
        e.queue.submit([c.finish()]);
        let o = read(e, &self.out[1], size, |b| b.to_vec());

        self.exposure = Some(exposure);
        if keep {
            self.was = Some((eye, w, h));
            self.turn ^= 1;
        }
        self.frame += 1;
        o
    }

    /// how many pictures there have been, to stir the chances with
    pub fn count(&self) -> u32 {
        self.frame
    }
    pub fn forget(&mut self) {
        self.was = None;
    }
}

fn buffer(d: &Device, size: u64, usage: BufferUsages) -> Buffer {
    d.create_buffer(&BufferDescriptor { label: None, size, usage, mapped_at_creation: false })
}

fn read<T>(e: &Engine, b: &Buffer, size: u64, f: impl Fn(&[u8]) -> T) -> T {
    b.slice(..size).map_async(MapMode::Read, |r| r.unwrap());
    e.wait();
    let o = f(&b.slice(..size).get_mapped_range().unwrap());
    b.unmap();
    o
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_program_is_sound() {
        let source = include_str!("moving.wgsl");
        let m = wgpu::naga::front::wgsl::parse_str(source).unwrap_or_else(|e| panic!("{}", e.emit_to_string(source)));
        let mut v = wgpu::naga::valid::Validator::new(wgpu::naga::valid::ValidationFlags::all(), wgpu::naga::valid::Capabilities::all());
        v.validate(&m).unwrap_or_else(|e| panic!("{}", e.emit_to_string(source)));
    }
}
