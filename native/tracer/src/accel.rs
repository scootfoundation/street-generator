//! What the hardware needs to find what a ray hits: a search tree for each shape, and one over everything that stands in the street.
use crate::shader::material;
use serde_json::Value;
use std::collections::HashMap;
use wgpu::util::DeviceExt;
use wgpu::*;

/// numbers in the record of each thing: where it is, back again, which shape and surface it has, its colour
pub const THING: usize = 44;

pub struct Trees {
    pub top: Tlas,
    pub shapes: usize,
    pub triangles: usize,
    pub things: usize,
    pub bytes: u64,
    was: Vec<u32>,
}

pub fn stands(o: &[u32]) -> [f32; 12] {
    let m = |i: usize| f32::from_bits(o[i]);
    [m(0), m(4), m(8), m(12), m(1), m(5), m(9), m(13), m(2), m(6), m(10), m(14)]
}

/// one thing that stands in the street
pub struct Thing {
    pub id: usize,
    pub shape: usize,
    pub solid: bool, // whatever a ray meets of it stops the ray
}

/// each shape once, however many things have it (where its corners' order and its corners start, and its triangles), and the things
pub fn things(wgsl: &str, scene: &Value, materials: &[u32], objects: &[u32]) -> (Vec<(u32, u32, u32)>, Vec<Thing>) {
    let at = |f: &str| material(wgsl, f).0;
    let size = material(wgsl, "color").1;
    let (see, cut, side, pass, thin) = (at("transparent"), at("alphaTest"), at("side"), at("transmission"), at("thinWall"));
    let mut which: HashMap<(u32, u32), usize> = HashMap::new();
    let (mut list, mut all) = (vec![], vec![]);
    for (i, q) in scene["info"].as_array().unwrap().iter().enumerate() {
        let o = &objects[i * THING..(i + 1) * THING];
        let m = &materials[o[35] as usize * size..];
        assert!(!(f32::from_bits(m[pass]) > 0.0 && m[thin] == 0), "glass with an inside is not in this test");
        let solid = m[see] == 0 && f32::from_bits(m[cut]) <= 0.0 && f32::from_bits(m[side]) == 0.0 && o[36] != 0;
        let n = q[3].as_u64().unwrap() as u32;
        if o[32] == 0 || n == 0 {
            continue;
        }
        let shape = *which.entry((o[33], o[34])).or_insert_with(|| {
            list.push((o[33], o[34], n));
            list.len() - 1
        });
        all.push(Thing { id: i, shape, solid });
    }
    (list, all)
}

impl Trees {
    pub fn new(device: &Device, queue: &Queue, wgsl: &str, scene: &Value, geometry: &[u32], materials: &[u32], objects: &[u32]) -> Self {
        let info = scene["info"].as_array().unwrap();
        let (list, all) = things(wgsl, scene, materials, objects);
        let mut blas: Vec<Blas> = vec![];
        let (mut next, mut triangles) = (0, 0);
        while next < list.len() {
            // some at a time, so that the corners they are made from are never all held twice
            let (mut corners, mut order, mut part) = (vec![], vec![], vec![]);
            while next < list.len() && order.len() < 6_000_000 {
                let (i0, v0, n) = list[next];
                let ix = &geometry[i0 as usize..(i0 + n * 3) as usize];
                let count = *ix.iter().max().unwrap() + 1;
                part.push(((corners.len() / 3) as u32, count, order.len() as u32, n * 3));
                for v in 0..count as usize {
                    let p = v0 as usize + v * 9;
                    corners.extend_from_slice(&geometry[p..p + 3]);
                }
                order.extend_from_slice(ix);
                triangles += n as usize;
                next += 1;
            }
            let hold = |d: &[u32]| {
                device.create_buffer_init(&util::BufferInitDescriptor { label: None, contents: bytemuck::cast_slice(d), usage: BufferUsages::BLAS_INPUT })
            };
            let (vb, ib) = (hold(&corners), hold(&order));
            let sizes: Vec<_> = part
                .iter()
                .map(|p| BlasTriangleGeometrySizeDescriptor {
                    vertex_format: VertexFormat::Float32x3,
                    vertex_count: p.1,
                    index_format: Some(IndexFormat::Uint32),
                    index_count: Some(p.3),
                    flags: AccelerationStructureGeometryFlags::empty(),
                })
                .collect();
            let made: Vec<Blas> = sizes
                .iter()
                .map(|s| {
                    device.create_blas(
                        &CreateBlasDescriptor {
                            label: None,
                            flags: AccelerationStructureFlags::PREFER_FAST_TRACE | AccelerationStructureFlags::ALLOW_COMPACTION,
                            update_mode: AccelerationStructureUpdateMode::Build,
                        },
                        BlasGeometrySizeDescriptors::Triangles { descriptors: vec![s.clone()] },
                    )
                })
                .collect();
            let work: Vec<_> = (0..part.len())
                .map(|k| BlasBuildEntry {
                    blas: &made[k],
                    geometry: BlasGeometries::TriangleGeometries(vec![BlasTriangleGeometry {
                        size: &sizes[k],
                        vertex_buffer: &vb,
                        first_vertex: part[k].0,
                        vertex_stride: 12,
                        index_buffer: Some(&ib),
                        first_index: Some(part[k].2),
                        transform_buffer: None,
                        transform_buffer_offset: None,
                    }]),
                })
                .collect();
            let mut e = device.create_command_encoder(&Default::default());
            e.build_acceleration_structures(&work, []);
            queue.submit([e.finish()]);
            for b in &made {
                b.prepare_compaction_async(|r| r.unwrap());
            }
            device.poll(PollType::wait_indefinitely()).unwrap();
            blas.extend(made.iter().map(|b| queue.compact_blas(b)));
            drop(work);
            drop(made);
            queue.submit([]);
            device.poll(PollType::wait_indefinitely()).unwrap();
        }
        let mut top = device.create_tlas(&CreateTlasDescriptor {
            label: None,
            max_instances: info.len() as u32,
            flags: AccelerationStructureFlags::PREFER_FAST_TRACE,
            update_mode: AccelerationStructureUpdateMode::Build,
        });
        for q in &all {
            let flags = if q.solid { AccelerationStructureInstanceFlags::FORCE_OPAQUE } else { AccelerationStructureInstanceFlags::FORCE_NO_OPAQUE };
            top[q.id] = Some(TlasInstance::new(&blas[q.shape], stands(&objects[q.id * THING..]), q.id as u32, 0xff, 0, flags));
        }
        let mut s = Self { top, shapes: list.len(), triangles, things: all.len(), bytes: 0, was: vec![] };
        s.build(device, queue);
        s.bytes = device.generate_allocator_report().map_or(0, |r| r.total_allocated_bytes);
        s.was = objects.to_vec();
        s
    }

    fn build(&self, device: &Device, queue: &Queue) {
        let mut e = device.create_command_encoder(&Default::default());
        e.build_acceleration_structures([], [&self.top]);
        queue.submit([e.finish()]);
    }

    /// puts everything that has moved where it is now
    pub fn place(&mut self, device: &Device, queue: &Queue, objects: &[u32]) {
        for i in 0..objects.len() / THING {
            let (a, b) = (&objects[i * THING..i * THING + 16], &self.was[i * THING..i * THING + 16]);
            if a != b && self.top[i].is_some() {
                self.top[i].as_mut().unwrap().transform = stands(a);
            }
        }
        self.was.copy_from_slice(objects);
        self.build(device, queue);
    }
}
