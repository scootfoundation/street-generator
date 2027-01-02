//! Draws a street with the graphics card's own ray tracing hardware, using the browser app's tracing program and finishing steps.
pub mod accel;
pub mod engine;
pub mod finish;
pub mod memory;
pub mod shader;

pub fn words(b: &[u8]) -> Vec<u32> {
    b.chunks_exact(4).map(|c| u32::from_le_bytes(c.try_into().unwrap())).collect()
}
