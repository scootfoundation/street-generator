//! Waits for a browser on this computer to build a street and hand it over: everything a picture needs, and nothing of a window.
use crate::{engine::Parts, hand, hand::Hands, sky::Sky};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};

/// one thing the page asks for: where, and what it sends with it
struct Ask {
    path: String,
    query: String,
    body: Vec<u8>,
}

/// the next one on this line, if it comes from our own page.
fn next(line: &mut BufReader<TcpStream>, own: &str) -> Option<Ask> {
    let mut first = String::new();
    line.read_line(&mut first).ok().filter(|n| *n > 0)?;
    let (mut size, mut host, mut origin) = (0, false, true);
    loop {
        let mut l = String::new();
        line.read_line(&mut l).ok().filter(|n| *n > 0)?;
        let Some((k, v)) = l.trim_end().split_once(':') else { break };
        let v = v.trim();
        match k.to_ascii_lowercase().as_str() {
            "content-length" => size = v.parse().ok()?,
            "host" => host = v == own,
            "origin" => origin = v == format!("http://{own}"),
            _ => {}
        }
    }
    if !host || !origin {
        return None;
    }
    let mut body = vec![0; size];
    line.read_exact(&mut body).ok()?;
    let url = first.split(' ').nth(1)?;
    let (path, query) = url.split_once('?').unwrap_or((url, ""));
    Some(Ask { path: path.into(), query: query.into(), body })
}

fn answer(to: &mut BufReader<TcpStream>, status: &str, kind: &str, b: &[u8]) {
    let head = format!("HTTP/1.1 {status}\r\ncontent-type: {kind}\r\ncontent-length: {}\r\n\r\n", b.len());
    let _ = to.get_mut().write_all(head.as_bytes()).and_then(|_| to.get_mut().write_all(b));
}
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};

/// says where the page is, and returns once the street is here. No other site may ask it for anything
pub fn street(web: &Path, w: u32, h: u32) -> Parts {
    let server = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let own = format!("127.0.0.1:{}", server.local_addr().unwrap().port());
    say!("http://{own}/");
    let hands = Arc::new(Mutex::new(Hands::default()));
    let web: Arc<Path> = web.into();
    let sky = Arc::new(Mutex::new(None));
    let (told, over) = mpsc::channel::<Result<(), String>>();
        // a browser opens up to six lines to one place, and keeps them open
        for _ in 0..12 {
            let (server, own, hands, sky, told, web) = (server.try_clone().unwrap(), own.clone(), hands.clone(), sky.clone(), told.clone(), web.clone());
            std::thread::spawn(move || loop {
                let Ok((line, _)) = server.accept() else { return };
                let _ = line.set_nodelay(true);
                let mut line = BufReader::new(line);
                loop {
                    let Some(Ask { path, query, body }) = next(&mut line, &own) else { break };
                    let path = path.as_str();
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
                        _ => match (path.strip_prefix("/hand/"), hand::file(&web, path)) {
                            (Some(name), _) => {
                                let mut h = hands.lock().unwrap();
                                h.give(name, query == "more", &body);
                                whole = h.whole;
                                ("text/plain", vec![])
                            }
                            (_, Some(Some(f))) => f,
                            _ => {
                                answer(&mut line, "404 Not Found", "text/plain", b"");
                                continue;
                            }
                        },
                    };
                    answer(&mut line, "200 OK", kind, &b);
                    if path == "/hand/sky.about" {
                        // while the browser makes the rest ready, most of the processor has nothing to do. Not here: the browser
                        // may send its next piece down this same line, and would wait
                        let stop = Arc::new(AtomicBool::new(false));
                        let told = stop.clone();
                        let draw = std::thread::spawn(move || bytemuck::cast_slice(&Sky::read(&body).0.begin(w as usize, h as usize, &told)).to_vec());
                        *sky.lock().unwrap() = Some((draw, stop));
                    }
                    if whole {
                        let _ = told.send(Ok(()));
                    }
                }
            });
        }
    if let Err(e) = over.recv().unwrap() {
        say!("FAILED {e}");
        std::process::exit(1)
    }
    if let Some((seen, stop)) = sky.lock().unwrap().take() {
        stop.store(true, Ordering::Relaxed);
        hands.lock().unwrap().give("sky.seen", false, &seen.join().unwrap());
    }
    let street = hands.lock().unwrap().take();
    street
}
