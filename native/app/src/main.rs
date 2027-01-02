//! The native app: today's editing screens in a window, with the street traced live in place of their 3D view.
//!   street-app [--serve 8123] [--try "sample=dominion#preview"]
//! --try: what would be in the address of the browser app, to open a street at once.
//! With a folder of a written-down street, or --street, it shows that one street alone and nothing can be edited:
//!   street-app <folder> | --street "st=dominion&v=after" [--measure [small]] [--serve 8123]
//! --street builds the street with the browser app's own code and hands it over, in place of a folder.
//! --keep <folder> with --street: also writes that street down, so that it opens without being built next time.
//! --slow with --serve: moving pictures at full size however long they take, for a computer without a graphics card.
//! --measure opens no window: it moves the camera by itself and prints how quick each picture was.
//! --serve opens no window either: it shows the same page to a browser on this computer, for testing.
#![cfg_attr(windows, windows_subsystem = "windows")] // no black window beside the app
mod desk;
mod live;
mod render;
mod view;

use desk::Desk;
use live::{Camera, Live};
use street_render::{engine::Parts, say};
use std::borrow::Cow;
use std::path::{Path, PathBuf};
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoop},
    window::WindowBuilder,
};
use wry::{http::Response, WebContext, WebViewBuilder};

type Answer = Response<Cow<'static, [u8]>>;

fn answer(kind: &str, body: impl Into<Cow<'static, [u8]>>) -> Answer {
    Response::builder().header("content-type", kind).header("cache-control", "no-store").body(body.into()).unwrap()
}
fn nothing() -> Answer {
    Response::builder().status(404).body(Cow::Borrowed(&b""[..])).unwrap()
}

/// everything the page can ask
#[derive(Clone)]
struct App {
    live: Live,
    desk: Desk,
    web: PathBuf, // the browser app's own files
    alone: bool,  // one street to look at, without the editing screens
}

/// the pages. Where the app was built they are read afresh each time, so a change shows without building again
macro_rules! page {
    ($web:expr, $name:literal) => {
        std::fs::read($web.join(concat!("native/app/page/", $name))).unwrap_or_else(|_| include_bytes!(concat!("../page/", $name)).to_vec())
    };
}

/// the browser app's page, with this app's own part added to it
fn editor(web: &Path) -> Option<Answer> {
    let html = String::from_utf8(std::fs::read(web.join("index.html")).ok()?).ok()?;
    let ours = r#"<link rel="stylesheet" href="app/app.css"><script type="module" src="app/app.js"></script></body>"#;
    Some(answer("text/html", html.replacen("</body>", ours, 1).into_bytes()))
}

fn file(app: &App, path: &str) -> Option<Answer> {
    const JS: &str = "text/javascript";
    let web = &app.web;
    Some(match path {
        "/" | "/index.html" if !app.alone => editor(web).unwrap_or_else(nothing),
        "/" => answer("text/html", page!(web, "index.html")),
        "/page.js" => answer(JS, page!(web, "page.js")),
        "/give.js" => answer(JS, &include_bytes!("../../page/give.js")[..]),
        "/builder" => answer("text/html", page!(web, "builder.html")),
        "/builder.js" => answer(JS, page!(web, "builder.js")),
        "/app/app.js" => answer(JS, page!(web, "app/app.js")),
        "/app/app.css" => answer("text/css", page!(web, "app/app.css")),
        "/app/cameras.js" => answer(JS, page!(web, "app/cameras.js")),
        "/app/desk.js" => answer(JS, page!(web, "app/desk.js")),
        "/app/pictures.js" => answer(JS, page!(web, "app/pictures.js")),
        "/CREDITS.txt" => std::fs::read(web.join("CREDITS.txt")).map_or_else(|_| nothing(), |b| answer("text/plain; charset=utf-8", b)),
        _ => match street_render::hand::file(web, path)? {
            Some((kind, b)) => answer(kind, b),
            None => nothing(),
        },
    })
}

/// what the page says and asks for. Some answers wait for the renderer, or for something to do
fn reply(app: &App, path: &str, query: &str, body: &[u8]) -> Answer {
    if let Some(r) = file(app, path) {
        return r;
    }
    let (live, desk) = (&app.live, &app.desk);
    let done = || answer("text/plain", &b""[..]);
    let json = |t: String| answer("application/json", t.into_bytes());
    let said = || serde_json::from_slice::<serde_json::Value>(body).unwrap_or_default();
    let after = || query.strip_prefix("after=").and_then(|n| n.parse().ok()).unwrap_or(0);
    match path {
        "/first" => json(live.first()),
        "/picture" => answer("application/octet-stream", live.next(after())),
        "/say" => {
            heard(live, &String::from_utf8_lossy(body));
            done()
        }
        "/save" => answer("text/plain", live.save().into_bytes()),
        "/note" => {
            say!("{}", String::from_utf8_lossy(body));
            done()
        }
        "/street" => {
            desk.street(said());
            done()
        }
        "/order" => {
            desk.order(said());
            done()
        }
        "/job" => json(desk.job()),
        "/state" => json(desk.state(after())),
        "/failed" => {
            desk.failed(&String::from_utf8_lossy(body));
            done()
        }
        "/sky" => {
            let (sky, v) = street_render::sky::Sky::read(body);
            let n = |k: &str| v[k].as_u64().unwrap() as usize;
            let dots: Vec<u8> = sky.draw(n("w"), n("h"), 1).iter().flat_map(|v| v.to_le_bytes()).collect();
            answer("application/octet-stream", dots)
        }
        _ => {
            if let Some(name) = path.strip_prefix("/hand/") {
                let of = query.split('&').find_map(|q| q.strip_prefix("job=")?.parse().ok());
                let more = query.split('&').any(|q| q == "more");
                return if desk.give(of, name, more, body) { done() } else { Response::builder().status(410).body(Cow::Borrowed(&b""[..])).unwrap() };
            }
            let Some((what, id)) = path[1..].split_once('/').and_then(|(w, id)| Some((w, id.parse::<u32>().ok()?))) else { return nothing() };
            match what {
                "cancel" => desk.cancel(id),
                "made" => return desk.file(id).and_then(|f| std::fs::read(f).ok()).map_or_else(nothing, |b| answer("image/png", b)),
                "reveal" => desk.file(id).iter().for_each(|f| reveal(f)),
                _ => return nothing(),
            }
            done()
        }
    }
}

/// shows a file in the system's own file manager
fn reveal(f: &Path) {
    use std::process::Command;
    let _ = if cfg!(windows) {
        Command::new("explorer").arg(format!("/select,{}", f.display())).spawn()
    } else if cfg!(target_os = "macos") {
        Command::new("open").arg("-R").arg(f).spawn()
    } else {
        Command::new("xdg-open").arg(f.parent().unwrap_or(f)).spawn()
    };
}

fn heard(live: &Live, text: &str) {
    let v: serde_json::Value = serde_json::from_str(text).unwrap_or_default();
    if let Some(c) = Camera::read(&v) {
        live.look(c);
    }
}

/// the same page for a browser on this computer. Only for testing: no other site may ask it for anything
fn serve(app: App, port: u16) {
    let server = tiny_http::Server::http(("127.0.0.1", port)).unwrap();
    say!("http://127.0.0.1:{port}/");
    let own = format!("127.0.0.1:{port}");
    for mut q in server.incoming_requests() {
        let head = |k: &str| q.headers().iter().find(|h| h.field.as_str().as_str().eq_ignore_ascii_case(k)).map(|h| h.value.to_string());
        if head("host").as_deref() != Some(&own) || head("origin").is_some_and(|o| o != format!("http://{own}")) {
            let _ = q.respond(tiny_http::Response::empty(403));
            continue;
        }
        let app = app.clone();
        std::thread::spawn(move || {
            let mut body = vec![];
            let _ = q.as_reader().read_to_end(&mut body);
            let url = q.url().to_string();
            let (path, query) = url.split_once('?').unwrap_or((&url, ""));
            let r = reply(&app, path, query, &body);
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

/// a page that can ask the app for things
fn page<'a>(app: &App, kept: &'a mut WebContext) -> WebViewBuilder<'a> {
    let (asks, tells) = (app.clone(), app.live.clone());
    let b = WebViewBuilder::new_with_web_context(kept)
        .with_asynchronous_custom_protocol("street".into(), move |_, q, give| {
            // not here, where the window would wait with it
            let app = asks.clone();
            std::thread::spawn(move || give.respond(reply(&app, q.uri().path(), q.uri().query().unwrap_or(""), q.body())));
        })
        .with_ipc_handler(move |q| heard(&tells, q.body()));
    #[cfg(windows)]
    let b = {
        use wry::WebViewBuilderExtWindows;
        // the first is what wry asks for by itself; the rest keep the page that builds streets at full speed
        b.with_additional_browser_args("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows")
    };
    b
}

fn main() {
    speak();
    // whatever goes wrong, on any thread, is in last-run.txt too: there may be no one to read what is printed
    let usual = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |why| {
        say!("STOPPED {why}");
        usual(why);
    }));
    let args: Vec<String> = std::env::args().skip(1).collect();
    let after = |k: &str| args.iter().position(|a| a == k).and_then(|i| args.get(i + 1)).cloned();
    let street = after("--street");
    let beside = std::env::current_exe().unwrap().parent().unwrap().to_path_buf();
    if args.iter().any(|a| a == "--measure") {
        let dir = args.first().filter(|a| !a.starts_with("--")).cloned().unwrap_or(beside.join("scene").to_string_lossy().into_owned());
        return view::measure(&dir, args.iter().any(|a| a == "small"));
    }
    // the browser app's files: beside the program, or where it was built
    let web = Some(beside.join("web")).filter(|w| w.exists()).unwrap_or_else(|| Path::new(env!("CARGO_MANIFEST_DIR")).join("../.."));
    let folder = args.first().filter(|a| !a.starts_with("--"));
    let slow = args.iter().any(|a| a == "--slow");
    let live = Live::start(slow);
    let desk = Desk::new(live.clone(), after("--keep"), !slow);
    let app = App { live: live.clone(), desk, web, alone: folder.is_some() || street.is_some() };
    if let Some(dir) = folder {
        live.open(0, Parts::Folder(dir.clone()), || {});
    }
    if let Some(port) = after("--serve") {
        return serve(app, port.parse().unwrap());
    }

    let events = EventLoop::new();
    let size = if app.alone { LogicalSize::new(1280.0, 800.0) } else { LogicalSize::new(1500.0, 900.0) };
    let window = WindowBuilder::new().with_title("Street generator").with_inner_size(size).build(&events).unwrap();
    let at = if cfg!(windows) { "http://street.localhost/" } else { "street://localhost/" };
    // streets, and what was chosen last, are kept here, wherever the program itself is
    let mut kept = WebContext::new(dirs::data_local_dir().map(|d| d.join("Street generator")));
    let first = street.map(|s| s.replacen("st=", "street=", 1)).or_else(|| after("--try"));
    let editor = page(&app, &mut kept).with_url(first.map_or(at.to_string(), |s| format!("{at}?{s}")));
    #[cfg(not(target_os = "linux"))]
    let _editor = editor.build(&window).unwrap();
    // a second page that builds streets, so that the first never has to wait. One dot, as a page that is hidden is slowed down
    #[cfg(not(target_os = "linux"))]
    let _builder = (!app.alone).then(|| {
        let dot = wry::Rect { position: tao::dpi::LogicalPosition::new(0, 0).into(), size: LogicalSize::new(1, 1).into() };
        page(&app, &mut kept).with_url(format!("{at}builder")).with_bounds(dot).with_focused(false).build_as_child(&window).unwrap()
    });
    #[cfg(target_os = "linux")]
    let _editor = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        editor.build_gtk(window.default_vbox().unwrap()).unwrap()
    };
    events.run(move |e, _, flow| {
        *flow = ControlFlow::Wait;
        if let Event::WindowEvent { event: WindowEvent::CloseRequested, .. } = e {
            live.stop();
            *flow = ControlFlow::Exit;
        }
    });
}
