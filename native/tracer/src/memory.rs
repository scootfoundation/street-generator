//! How much of the computer's memory this program holds, and the most it has held.
#[cfg(windows)]
fn read() -> (u64, u64) {
    #[repr(C)]
    #[derive(Default)]
    struct Counters {
        cb: u32,
        faults: u32,
        peak: usize,
        now: usize,
        rest: [usize; 4],
        private: usize,
        peak_private: usize,
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn GetCurrentProcess() -> isize;
        fn K32GetProcessMemoryInfo(p: isize, c: *mut Counters, n: u32) -> i32;
    }
    let mut c = Counters::default();
    c.cb = std::mem::size_of::<Counters>() as u32;
    // Safety: the system fills in a record of the size it is told
    unsafe { K32GetProcessMemoryInfo(GetCurrentProcess(), &mut c, c.cb) };
    (c.now as u64, c.peak as u64)
}
#[cfg(not(windows))]
fn read() -> (u64, u64) {
    let s = std::fs::read_to_string("/proc/self/status").unwrap_or_default();
    let f = |k: &str| s.lines().find(|l| l.starts_with(k)).and_then(|l| l.split_whitespace().nth(1)?.parse::<u64>().ok()).unwrap_or(0) * 1024;
    (f("VmRSS"), f("VmHWM"))
}
pub fn now() -> String {
    format!("{} MB", read().0 >> 20)
}
pub fn most() -> String {
    format!("{} MB", read().1 >> 20)
}
