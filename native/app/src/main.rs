//! The native app, first step: a window that shows one street, traced live, with a camera you can move.
//!   street-app [folder of a written-down street] [--street "st=dominion&v=after"] [--measure [small]] [--serve 8123]
//! --street builds the street with the browser app's own code and hands it over, in place of a folder.
//! --keep <folder> with --street: also writes that street down, so that it opens without being built next time.
//! --slow with --serve: moving pictures at full size however long they take, for a computer without a graphics card.
//! --measure opens no window: it moves the camera by itself and prints how quick each picture was.
//! --serve opens no window either: it shows the same page to a browser on this computer, for testing.
#![cfg_attr(windows, windows_subsystem = "windows")] // no black window beside the app
mod live;

use live::{Camera, Live};
use street_render::say;
use std::borrow::Cow;
use std::path::{Path, PathBuf};
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoop},
    window::WindowBuilder,
};
use wry::{http::Response, WebViewBuilder};

type Answer = Response<Cow<'static, [u8]>>;

fn answer(kind: &str, body: impl Into<Cow<'static, [u8]>>) -> Answer {
    Response::builder().header("content-type", kind).header("cache-control", "no-store").body(body.into()).unwrap()
}
fn nothing() -> Answer {
    Response::builder().status(404).body(Cow::Borrowed(&b""[..])).unwrap()
}

/// the page, and the browser app's own files
fn file(web: &Path, path: &str) -> Option<Answer> {
    const JS: &str = "text/javascript";
    Some(match path {
        "/" => answer("text/html", &include_bytes!("../page/index.html")[..]),
        "/page.js" => answer(JS, &include_bytes!("../page/page.js")[..]),
        "/give.js" => answer(JS, &include_bytes!("../page/give.js")[..]),
        _ => {
            let mut parts = path.split('/').skip(1);
            if !matches!(parts.next(), Some("js" | "vendor" | "assets")) {
                return None;
            }
            if path.contains("..") || path.contains(['\\', ':', '%']) {
                return Some(nothing());
            }
            let kind = match path.rsplit('.').next().unwrap_or("") {
                "js" | "mjs" => JS,
                "json" => "application/json",
                "svg" => "image/svg+xml",
                "css" => "text/css",
                "png" => "image/png",
                "jpg" => "image/jpeg",
                "webp" => "image/webp",
                "wasm" => "application/wasm",
                _ => "application/octet-stream",
            };
            std::fs::read(web.join(&path[1..])).map(|b| answer(kind, b)).unwrap_or_else(|_| nothing())
        }
    })
}

/// what the page says and asks for. Some answers wait for the renderer
fn reply(live: &Live, web: &Path, path: &str, query: &str, body: &[u8]) -> Answer {
    if let Some(r) = file(web, path) {
        return r;
    }
    match path {
        "/first" => answer("application/json", live.first().into_bytes()),
        "/picture" => answer("application/octet-stream", live.next(query.strip_prefix("after=").and_then(|n| n.parse().ok()).unwrap_or(0))),
        "/say" => {
            heard(live, &String::from_utf8_lossy(body));
            answer("text/plain", &b""[..])
        }
        "/save" => answer("text/plain", live.save().into_bytes()),
        "/note" => {
            say!("{}", String::from_utf8_lossy(body));
            answer("text/plain", &b""[..])
        }
        _ => match path.strip_prefix("/hand/") {
            Some(name) => {
                live.give(name, query == "more", body);
                answer("text/plain", &b""[..])
            }
            None => nothing(),
        },
    }
}

fn heard(live: &Live, text: &str) {
    let v: serde_json::Value = serde_json::from_str(text).unwrap_or_default();
    if let Some(c) = Camera::read(&v) {
        live.look(c);
    }
}

/// the same page for a browser on this computer. Only for testing: no other site may ask it for anything
fn serve(live: Live, web: PathBuf, port: u16) {
    let server = tiny_http::Server::http(("127.0.0.1", port)).unwrap();
    say!("http://127.0.0.1:{port}/");
    let own = format!("127.0.0.1:{port}");
    for mut q in server.incoming_requests() {
        let head = |k: &str| q.headers().iter().find(|h| h.field.as_str().as_str().eq_ignore_ascii_case(k)).map(|h| h.value.to_string());
        if head("host").as_deref() != Some(&own) || head("origin").is_some_and(|o| o != format!("http://{own}")) {
            let _ = q.respond(tiny_http::Response::empty(403));
            continue;
        }
        let (live, web) = (live.clone(), web.clone());
        std::thread::spawn(move || {
            let mut body = vec![];
            let _ = q.as_reader().read_to_end(&mut body);
            let url = q.url().to_string();
            let (path, query) = url.split_once('?').unwrap_or((&url, ""));
            let r = reply(&live, &web, path, query, &body);
            let kind = r.headers().get("content-type").and_then(|k| k.to_str().ok()).unwrap_or("text/plain").to_string();
            let status = r.status().as_u16();
            let kind = tiny_http::Header::from_bytes("content-type", kind).unwrap();
            let _ = q.respond(tiny_http::Response::from_data(r.into_body().into_owned()).with_status_code(status).with_header(kind));
        });
    }
}

/// started from a command line, it prints there
#[cfg(windows)]
fn speak() {
    #[link(name = "kernel32")]
    extern "system" {
        fn AttachConsole(process: u32) -> i32;
        fn GetStdHandle(which: u32) -> isize;
    }
    // Safety: plain calls into Windows. Not when the words already go to a file
    unsafe {
        if GetStdHandle(-11i32 as u32) == 0 {
            AttachConsole(u32::MAX);
        }
    }
}
#[cfg(not(windows))]
fn speak() {}

fn main() {
    speak();
    let args: Vec<String> = std::env::args().skip(1).collect();
    let after = |k: &str| args.iter().position(|a| a == k).and_then(|i| args.get(i + 1)).cloned();
    let street = after("--street");
    let beside = std::env::current_exe().unwrap().parent().unwrap().to_path_buf();
    let dir = args.first().filter(|a| !a.starts_with("--")).cloned().unwrap_or(beside.join("scene").to_string_lossy().into_owned());
    if args.iter().any(|a| a == "--measure") {
        return live::measure(&dir, args.iter().any(|a| a == "small"));
    }
    // the browser app's files: beside the program, or where it was built
    let web = Some(beside.join("web")).filter(|w| w.exists()).unwrap_or_else(|| Path::new(env!("CARGO_MANIFEST_DIR")).join("../.."));
    let live = Live::start(street.is_none().then_some(dir), after("--keep"), args.iter().any(|a| a == "--slow"));
    if let Some(port) = after("--serve") {
        return serve(live, web, port.parse().unwrap());
    }

    let events = EventLoop::new();
    let window = WindowBuilder::new().with_title("Street generator").with_inner_size(LogicalSize::new(1280.0, 800.0)).build(&events).unwrap();
    let (asks, tells) = (live.clone(), live.clone());
    let at = if cfg!(windows) { "http://street.localhost/" } else { "street://localhost/" };
    let url = street.map_or(at.to_string(), |s| format!("{at}?{}", s.replacen("st=", "street=", 1)));
    let builder = WebViewBuilder::new()
        .with_asynchronous_custom_protocol("street".into(), move |_, q, give| {
            // not here, where the window would wait with it
            let (live, web) = (asks.clone(), web.clone());
            std::thread::spawn(move || give.respond(reply(&live, &web, q.uri().path(), q.uri().query().unwrap_or(""), q.body())));
        })
        .with_ipc_handler(move |q| heard(&tells, q.body()))
        .with_url(url);
    #[cfg(not(target_os = "linux"))]
    let _page = builder.build(&window).unwrap();
    #[cfg(target_os = "linux")]
    let _page = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        builder.build_gtk(window.default_vbox().unwrap()).unwrap()
    };
    events.run(move |e, _, flow| {
        *flow = ControlFlow::Wait;
        if let Event::WindowEvent { event: WindowEvent::CloseRequested, .. } = e {
            live.stop();
            *flow = ControlFlow::Exit;
        }
    });
}
