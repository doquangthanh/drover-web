//! The Electron window (`_internal/electron/drover-electron`, next to this program).

use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

const ELECTRON: &str = if cfg!(windows) { "drover-electron.exe" } else { "drover-electron" };

/// Linux: Chromium's sandbox needs unprivileged user namespaces or a setuid-root `chrome-sandbox`. Ubuntu 23.10+
/// blocks the first through AppArmor, and a per-user install can't make the helper setuid root: Electron would
/// abort at start. Then it runs without the OS sandbox (its pages are still isolated from Node and each other).
pub fn needs_no_sandbox(userns_restricted: bool, helper_setuid_root: bool) -> bool {
    userns_restricted && !helper_setuid_root
}

fn next_to_exe(rel: &[&str]) -> Option<PathBuf> {
    let mut p = std::env::current_exe().ok()?.parent()?.to_path_buf();
    p.extend(rel);
    p.is_file().then_some(p)
}

#[cfg(target_os = "linux")]
fn sandbox_args(electron: &Path) -> Vec<&'static str> {
    use std::os::unix::fs::MetadataExt;
    let restricted = std::fs::read_to_string("/proc/sys/kernel/apparmor_restrict_unprivileged_userns")
        .is_ok_and(|s| s.trim() == "1");
    let helper = electron.with_file_name("chrome-sandbox");
    let setuid_root = std::fs::metadata(helper).is_ok_and(|m| m.uid() == 0 && m.mode() & 0o4000 != 0);
    if needs_no_sandbox(restricted, setuid_root) {
        eprintln!("note: this system blocks Chromium's sandbox for per-user installs; starting Electron with --no-sandbox");
        return vec!["--no-sandbox"];
    }
    vec![]
}

#[cfg(not(target_os = "linux"))]
fn sandbox_args(_electron: &Path) -> Vec<&'static str> {
    vec![]
}

/// Start `program` so that it outlives this launcher.
fn spawn_detached(program: &Path, args: &[&str], dr: &Path) -> std::io::Result<()> {
    let mut cmd = Command::new(program);
    cmd.args(args).stdin(Stdio::null());
    cmd.env("DROVER_BIN", dr); // the Electron window restarts the daemon with the same program
    #[cfg(unix)]
    std::os::unix::process::CommandExt::process_group(&mut cmd, 0);
    cmd.spawn().map(|_| ())
}

/// Start the Electron window; false when this install has none or it cannot start. The daemon must already be up:
/// the window only connects to it.
pub fn open(dr: &Path) -> bool {
    let Some(electron) = next_to_exe(&["_internal", "electron", ELECTRON]) else {
        eprintln!("this install has no Electron window (_internal/electron/{ELECTRON})");
        return false;
    };
    match spawn_detached(&electron, &sandbox_args(&electron), dr) {
        Ok(()) => true,
        Err(e) => {
            eprintln!("cannot start {} ({e})", electron.display());
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sandbox_off_only_when_blocked_and_no_setuid_helper() {
        assert!(needs_no_sandbox(true, false));
        assert!(!needs_no_sandbox(true, true));
        assert!(!needs_no_sandbox(false, false));
        assert!(!needs_no_sandbox(false, true));
    }
}
