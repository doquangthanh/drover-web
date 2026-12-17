//! `drover`: starts the daemon, then opens the Electron window (`_internal/electron/drover-electron`). Closing the
//! window never stops agents: they live in the daemon. Without the Electron window (a dev build) the UI opens in the
//! system browser.

#![cfg_attr(windows, windows_subsystem = "windows")]

mod daemon_link;
mod electron_window;
mod launcher;

fn open_in_system_browser(url: &str) {
    let opener = if cfg!(windows) { "explorer" } else if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
    let _ = std::process::Command::new(opener).arg(url).spawn();
}

fn main() {
    launcher::hand_over_if_needed();
    if std::env::var_os("DROVER_WINDOW").is_some_and(|v| v != "electron") {
        eprintln!("note: DROVER_WINDOW is ignored: Electron is the only Drover window now");
    }
    let info = match daemon_link::ensure_daemon() {
        Ok(info) => info,
        Err(e) => {
            eprintln!("error: {e}");
            std::process::exit(10);
        }
    };
    if electron_window::open(&daemon_link::dr_binary()) {
        return;
    }
    let Some(url) = daemon_link::ui_url(&info) else {
        eprintln!("error: daemon.json has no port/token");
        std::process::exit(10);
    };
    eprintln!("opening the UI in the browser");
    open_in_system_browser(&url);
}
