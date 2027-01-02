//! Takes a street from the browser's half, piece by piece, and serves that half its files.
use crate::engine::Parts;
use serde_json::Value;
use std::collections::HashMap;
use std::path::Path;

/// the browser app's own files, and what of them is not ours to give: (kind, content). None: not one of them
pub fn file(web: &Path, path: &str) -> Option<Option<(&'static str, Vec<u8>)>> {
    let mut parts = path.split('/').skip(1);
    if !matches!(parts.next(), Some("js" | "vendor" | "assets" | ".maps")) {
        return None;
    }
    if path.contains("..") || path.contains(['\\', ':', '%']) {
        return Some(None);
    }
    let kind = match path.rsplit('.').next().unwrap_or("") {
        "js" | "mjs" => "text/javascript",
        "json" => "application/json",
        "svg" => "image/svg+xml",
        "css" => "text/css",
        "png" => "image/png",
        "jpg" => "image/jpeg",
        "webp" => "image/webp",
        "wasm" => "application/wasm",
        _ => "application/octet-stream",
    };
    Some(std::fs::read(web.join(&path[1..])).map(|b| (kind, b)).ok())
}

#[derive(Default)]
pub struct Hands {
    given: HashMap<String, Vec<u8>>,
    sheet: (usize, usize), // the sheet of all the surfaces' pictures: across, and up
    pub whole: bool,       // all of it is here
}

impl Hands {
    /// a piece of a street. The last is its list of contents
    pub fn give(&mut self, name: &str, more: bool, body: &[u8]) {
        // pictures go straight to their place on the sheet: a line that says where, then the picture
        if name == "pictures" {
            let end = body.iter().position(|b| *b == b'\n').unwrap();
            let v: Value = serde_json::from_slice(&body[..end]).unwrap();
            let n = |v: &Value, k: &str| v[k].as_u64().unwrap() as usize;
            let sheet = self.given.entry("sheet".into()).or_default();
            if sheet.is_empty() {
                self.sheet = (n(&v, "w"), n(&v, "h"));
                *sheet = vec![0; self.sheet.0 * self.sheet.1 * n(&v, "layers") * 4];
            }
            let p = &v["at"];
            let (w, h, from) = (n(p, "w"), n(p, "h"), &body[end + 1..]);
            assert_eq!(from.len(), w * h * 4, "a picture is not whole");
            let first = (n(p, "page") * self.sheet.1 + n(p, "y")) * self.sheet.0 * 4;
            let (x, flip) = (n(p, "x") * 4, p["flip"] == true);
            // by itself: the rest of the processor is drawing the sky, and would finish that first
            sheet[first..].chunks_mut(self.sheet.0 * 4).take(h).enumerate().for_each(|(y, row)| {
                let y = if flip { h - 1 - y } else { y };
                row[x..x + w * 4].copy_from_slice(&from[y * w * 4..(y + 1) * w * 4]);
            });
            return;
        }
        let to = self.given.entry(name.into()).or_default();
        if !more {
            to.clear();
        }
        to.extend_from_slice(body);
        self.whole |= name == "scene.json";
    }

    pub fn take(&mut self) -> Parts {
        self.whole = false;
        // vendor/pathtracer.js works this table out from fixed numbers alone (EnergyTexture). To make it again after an
        // update of that file: leave out `energy` in js/native.js once, and --keep has it, the one sheet of 32 x 32 x 31
        self.given.entry("energy".into()).or_insert_with(|| include_bytes!("energy.bin").to_vec());
        Parts::Given(std::mem::take(&mut self.given))
    }
}
