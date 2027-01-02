//! Waits for a browser on this computer to build a street and hand it over: everything a picture needs, and nothing of a window.
use crate::{engine::Parts, hand, hand::Hands, sky::Sky};
use std::path::Path;
use std::sync::{mpsc, Mutex};
use tiny_http::{Header, Response, Server};

/// says where the page is, and returns once the street is here. No other site may ask it for anything
pub fn street(web: &Path, w: u32, h: u32) -> Parts {
    let server = Server::http(("127.0.0.1", 0)).unwrap();
    let own = format!("127.0.0.1:{}", server.server_addr().to_ip().unwrap().port());
    say!("http://{own}/");
    let hands = Mutex::new(Hands::default());
    let (told, over) = mpsc::channel::<Result<(), String>>();
    std::thread::scope(|s| {
        for _ in 0..8 {
            let (server, own, hands, told) = (&server, &own, &hands, told.clone());
            s.spawn(move || {
                while let Ok(mut q) = server.recv() {
                    let head = |k: &str| q.headers().iter().find(|h| h.field.as_str().as_str().eq_ignore_ascii_case(k)).map(|h| h.value.to_string());
                    if head("host").as_ref() != Some(own) || head("origin").is_some_and(|o| o != format!("http://{own}")) {
                        let _ = q.respond(Response::empty(403));
                        continue;
                    }
                    let mut body = Vec::with_capacity(q.body_length().unwrap_or(0));
                    let _ = q.as_reader().read_to_end(&mut body);
                    let url = q.url().to_string();
                    let (path, query) = url.split_once('?').unwrap_or((&url, ""));
                    let mut whole = false;
                    let (kind, b) = match path {
                        "/" => ("text/html", include_bytes!("../../page/picture.html").to_vec()),
                        "/give.js" => ("text/javascript", include_bytes!("../../page/give.js").to_vec()),
                        "/sky" => {
                            let (sky, v) = Sky::read(&body);
                            let n = |k: &str| v[k].as_u64().unwrap() as usize;
                            ("application/octet-stream", bytemuck::cast_slice(&sky.draw(n("w"), n("h"), 1)).to_vec())
                        }
                        "/note" => {
                            say!("{}", String::from_utf8_lossy(&body));
                            ("text/plain", vec![])
                        }
                        "/failed" => {
                            let _ = told.send(Err(String::from_utf8_lossy(&body).into()));
                            ("text/plain", vec![])
                        }
                        _ => match (path.strip_prefix("/hand/"), hand::file(web, path)) {
                            (Some(name), _) => {
                                let mut h = hands.lock().unwrap();
                                h.give(name, query == "more", &body);
                                whole = h.whole;
                                ("text/plain", vec![])
                            }
                            (_, Some(Some(f))) => f,
                            _ => {
                                let _ = q.respond(Response::empty(404));
                                continue;
                            }
                        },
                    };
                    let _ = q.respond(Response::from_data(b).with_header(Header::from_bytes("content-type", kind).unwrap()));
                    if path == "/hand/sky.about" {
                        // while the browser makes the rest ready, most of the processor has nothing to do
                        let seen = bytemuck::cast_slice(&Sky::read(&body).0.seen(w as usize, h as usize)).to_vec();
                        hands.lock().unwrap().give("sky.seen", false, &seen);
                    }
                    if whole {
                        let _ = told.send(Ok(()));
                    }
                }
            });
        }
        let r = over.recv().unwrap();
        (0..8).for_each(|_| server.unblock());
        r.unwrap_or_else(|e| {
            say!("FAILED {e}");
            std::process::exit(1)
        });
    });
    hands.into_inner().unwrap().take()
}
