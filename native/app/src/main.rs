//! The native app, first step: a window that shows one written-down street, traced live, with a camera you can move.
//!   street-app [folder of the street] [--measure [small]]
//! --measure opens no window: it moves the camera by itself and prints how quick each picture was.
mod live;

use live::{Camera, Live};
use std::borrow::Cow;
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoop},
    window::WindowBuilder,
};
use wry::{http::Response, WebViewBuilder};

fn answer(kind: &str, body: impl Into<Cow<'static, [u8]>>) -> Response<Cow<'static, [u8]>> {
    Response::builder().header("content-type", kind).header("cache-control", "no-store").body(body.into()).unwrap()
}

/// the page and the parts of the browser app it uses, which are built into the program
fn file(path: &str) -> Option<Response<Cow<'static, [u8]>>> {
    const JS: &str = "text/javascript";
    Some(match path {
        "/" => answer("text/html", &include_bytes!("../page/index.html")[..]),
        "/page.js" => answer(JS, &include_bytes!("../page/page.js")[..]),
        "/js/camera.js" => answer(JS, &include_bytes!("../../../js/camera.js")[..]),
        "/vendor/three.module.js" => answer(JS, &include_bytes!("../../../vendor/three.module.js")[..]),
        "/vendor/three.core.js" => answer(JS, &include_bytes!("../../../vendor/three.core.js")[..]),
        _ => return None,
    })
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let beside = std::env::current_exe().unwrap().parent().unwrap().join("scene");
    let dir = args.iter().find(|a| !a.starts_with("--") && *a != "small").cloned().unwrap_or(beside.to_string_lossy().into_owned());
    if args.iter().any(|a| a == "--measure") {
        return live::measure(&dir, args.iter().any(|a| a == "small"));
    }
    let live = Live::start(dir);

    let events = EventLoop::new();
    let window = WindowBuilder::new().with_title("Street generator").with_inner_size(LogicalSize::new(1280.0, 800.0)).build(&events).unwrap();
    let (asks, tells) = (live.clone(), live.clone());
    let builder = WebViewBuilder::new()
        .with_asynchronous_custom_protocol("street".into(), move |_, q, give| {
            let path = q.uri().path().to_string();
            if let Some(r) = file(&path) {
                return give.respond(r);
            }
            // these wait for the renderer, so not here, where the window would wait with them
            let (live, after) = (asks.clone(), q.uri().query().and_then(|q| q.strip_prefix("after=")?.parse().ok()).unwrap_or(0));
            std::thread::spawn(move || match path.as_str() {
                "/first" => give.respond(answer("application/json", live.first().into_bytes())),
                "/picture" => give.respond(answer("application/octet-stream", live.next(after))),
                _ => give.respond(Response::builder().status(404).body(Cow::Borrowed(&b""[..])).unwrap()),
            });
        })
        .with_ipc_handler(move |q| {
            let v: serde_json::Value = serde_json::from_str(q.body()).unwrap_or_default();
            if v == "save" {
                tells.save();
            } else if let Some(c) = Camera::read(&v) {
                tells.look(c);
            }
        })
        .with_url(if cfg!(windows) { "http://street.localhost/" } else { "street://localhost/" });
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
