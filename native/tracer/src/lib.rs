//! Draws a street with the graphics card's own ray tracing hardware, using the browser app's tracing program and finishing steps.
/// prints a line, and keeps it in last-run.txt beside the program: an app with a window may have nowhere to print
#[macro_export]
macro_rules! say {
    ($($a:tt)*) => { $crate::told(&format!($($a)*)) };
}

pub fn told(line: &str) {
    use std::io::Write;
    use std::sync::{LazyLock, Mutex};
    static LOG: LazyLock<Mutex<Option<std::fs::File>>> = LazyLock::new(|| Mutex::new(std::env::current_exe().ok().and_then(|p| std::fs::File::create(p.with_file_name("last-run.txt")).ok())));
    let _ = writeln!(std::io::stdout(), "{line}");
    if let Some(f) = &mut *LOG.lock().unwrap() {
        let _ = writeln!(f, "{line}");
    }
}

pub mod accel;
pub mod browser;
pub mod cpu;
pub mod engine;
pub mod finish;
pub mod hand;
pub mod memory;
pub mod moving;
pub mod shader;
pub mod sky;

pub fn words(b: &[u8]) -> Vec<u32> {
    b.chunks_exact(4).map(|c| u32::from_le_bytes(c.try_into().unwrap())).collect()
}
