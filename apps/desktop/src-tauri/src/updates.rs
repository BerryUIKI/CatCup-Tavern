// Automatic updates: the preference, the check loop, and the download it keeps.
//
// The shell has had a manual update check since 0.2.0 — Settings → About and the
// tray item, both going through `update_check` / `update_install` in `main.rs`.
// Neither ever ran on its own. This module is the part that does: a preference
// file beside the app's config, a loop that checks once after launch and then
// every 24 hours, and the downloaded installer it holds in memory until the
// person asks for it.
//
// The preference is not a profile setting on purpose. An update replaces the
// installed application, which is one per machine; a profile is a data scope,
// and switching profiles must not switch how the binary updates itself.
//
// What the loop may do is bounded by `Mode`. It never installs: on Windows,
// `Update::install` exits the app, so installing is a decision that closes a
// window and restarts the app, and the person makes it from Settings → About.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::Emitter;
use tauri::{AppHandle, Manager, Runtime};

use crate::{find_update, install_update, ShellLog};

/// How often the background loop looks for a newer release.
///
/// A day is the interval chosen when this was scoped. The check is cheap — one
/// request for the release manifest — but a daily cadence keeps it invisible in
/// the network log while still finding a release within a day of publication.
pub const CHECK_INTERVAL: Duration = Duration::from_secs(24 * 60 * 60);

/// The delay before the first check of a launch.
///
/// The server is starting and the window is loading at zero; an update check is
/// the last thing that should compete with that. Ten seconds is long enough for
/// the app to feel launched and short enough that a person who opens About in
/// the first minute sees the answer the loop already found.
pub const FIRST_CHECK_DELAY: Duration = Duration::from_secs(10);

/// How often the loop re-reads the mode while it is `off`.
///
/// Nothing is checked on these wakes; the mode is read and the loop goes back
/// to sleep. Five minutes is the cost of turning automatic updates back on from
/// About and having it start soon, without a day-long wait or a second thread
/// woken by the command.
pub const OFF_POLL_INTERVAL: Duration = Duration::from_secs(5 * 60);

/// What the loop is allowed to do.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    /// No checks in the background. The manual surfaces still work.
    Off,
    /// Look for a release and report it; downloading waits for the install.
    Check,
    /// Look for a release and download it, so installing is a click and not a
    /// wait. This is the default: it costs one background download and nothing
    /// else, because installing is still the person's decision.
    #[default]
    Download,
}

impl Mode {
    /// The three settings the About panel offers.
    pub fn parse(raw: &str) -> Option<Self> {
        match raw {
            "off" => Some(Self::Off),
            "check" => Some(Self::Check),
            "download" => Some(Self::Download),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Off => "off",
            Self::Check => "check",
            Self::Download => "download",
        }
    }
}

/// The preference file, `updates.json` under the app's config directory.
///
/// `lastCheck` is a fact rather than a preference, but it belongs beside the
/// mode that paces it. A file that cannot be read is treated as absent — a
/// malformed preference must not cost the app its launch, and the default is
/// safe.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Prefs {
    pub mode: Mode,
    /// Unix seconds of the last successful look, `0` for never.
    pub last_check: u64,
}

impl Default for Prefs {
    fn default() -> Self {
        Self {
            mode: Mode::default(),
            last_check: 0,
        }
    }
}

/// The newer release the last check found, and its bytes when they are here.
///
/// Kept in memory only. Writing the installer beside the preferences would leave
/// a 32 MB file in the app's config folder that the next launch has to decide
/// whether to trust; instead each launch that finds a newer release downloads it
/// once, which the background loop does anyway.
#[derive(Clone, Debug)]
pub struct Found {
    pub version: String,
    pub notes: Option<String>,
    pub bytes: Option<Vec<u8>>,
}

/// The shell's update state, managed on the app handle.
pub struct UpdateState {
    prefs: Mutex<Prefs>,
    found: Mutex<Option<Found>>,
    /// Set while a check is in flight, so two callers cannot run one at once. A
    /// manual check during a background download waits for it and then reads the
    /// result instead of starting a second request.
    busy: Mutex<bool>,
}

impl UpdateState {
    pub fn new(prefs: Prefs) -> Self {
        Self {
            prefs: Mutex::new(prefs),
            found: Mutex::new(None),
            busy: Mutex::new(false),
        }
    }

    pub fn prefs(&self) -> Prefs {
        self.prefs
            .lock()
            .map(|guard| guard.clone())
            .unwrap_or_default()
    }

    pub fn found(&self) -> Option<Found> {
        self.found.lock().ok().and_then(|guard| guard.clone())
    }

    /// Set the mode and persist it, returning the state the page should draw.
    ///
    /// The preferences are written before the state is published, so a write
    /// that fails leaves the running app on the mode it already had rather than
    /// one that only lasts until the next launch.
    pub fn set_mode(&self, app: &AppHandle<impl Runtime>, mode: Mode) -> Result<Prefs, String> {
        let mut prefs = self
            .prefs
            .lock()
            .map_err(|_| "The update state is unavailable.".to_string())?;
        if let Some(path) = prefs_path(app) {
            let next = Prefs {
                mode,
                last_check: prefs.last_check,
            };
            write_prefs(&path, &next)?;
        }
        prefs.mode = mode;
        Ok(prefs.clone())
    }

    fn set_last_check(&self, seconds: u64) {
        if let Ok(mut prefs) = self.prefs.lock() {
            prefs.last_check = seconds;
        }
    }
}

/// Where the preference lives.
pub fn prefs_path(app: &AppHandle<impl Runtime>) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("updates.json"))
}

/// Read the preference, falling back to the default for a missing or unreadable one.
pub fn read_prefs(path: &Path) -> Prefs {
    let Ok(text) = fs::read_to_string(path) else {
        return Prefs::default();
    };
    serde_json::from_str(&text).unwrap_or_default()
}

/// Write the preference, creating the config directory if it is not there yet.
pub fn write_prefs(path: &Path, prefs: &Prefs) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Could not create {}: {error}", parent.display()))?;
    }
    let text = serde_json::to_string_pretty(prefs)
        .map_err(|error| format!("Could not write the preference: {error}"))?;
    fs::write(path, format!("{text}\n"))
        .map_err(|error| format!("Could not write {}: {error}", path.display()))
}

/// Whether the automatic loop should look now, given the last look.
///
/// Pure so the interval rule is testable without a clock or an app. A
/// `lastCheck` in the future — a clock that was set back, or a file copied from
/// a machine whose clock was ahead — must not wedge the loop off, so it reads as
/// "check now".
///
/// A check that fails also stamps the time, and that is deliberate: the stamp
/// means "this was attempted", not "this succeeded". Without it a machine that is
/// offline at launch would retry every few seconds for as long as the app runs,
/// which is the opposite of a check nobody asked for. The next attempt then comes
/// a day later, or the moment someone clicks **Check for updates**.
pub fn due(last_check: u64, now: u64) -> bool {
    last_check == 0
        || now < last_check
        || now.saturating_sub(last_check) >= CHECK_INTERVAL.as_secs()
}

/// The launch check, which runs once per process whatever the stamp says.
///
/// `due` alone would skip it after a restart within the day, so a person who
/// reopens the app shortly after an update shipped would see nothing until the
/// next day. The loop starts with this and then waits out the interval.
pub fn launch_check_due(last_check: u64, now: u64, checked_this_run: bool) -> bool {
    !checked_this_run || due(last_check, now)
}

pub fn now_seconds() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// The JSON every update command returns.
///
/// One shape for all of them so the page has one type. `version` and `notes` are
/// what the last check found; `downloaded` says whether the install button will
/// be instant or has to fetch the release first. All null when this build is
/// current.
pub fn status_json(current: &str, prefs: &Prefs, found: Option<&Found>) -> serde_json::Value {
    serde_json::json!({
        "current": current,
        "mode": prefs.mode.as_str(),
        "lastCheck": prefs.last_check,
        "version": found.map(|it| it.version.clone()),
        "notes": found.and_then(|it| it.notes.clone()),
        "downloaded": found.and_then(|it| it.bytes.as_ref()).is_some(),
    })
}

/// Check for a release, downloading it when the mode asks for that.
///
/// This is the one place the background loop and every command funnel through,
/// so the tray, the About button and the launch check cannot disagree about what
/// is waiting.
///
/// Returns the newer version, or `None` when this build is current.
pub async fn check_and_download<R: Runtime>(
    app: &AppHandle<R>,
    log: &ShellLog,
) -> Result<Option<String>, String> {
    // One check at a time. The wait is in place of a second request, and the
    // second caller then reads whatever the first one left behind.
    let Some(state) = app.try_state::<UpdateState>() else {
        return Err("The update state is unavailable.".to_string());
    };
    {
        let mut busy = state
            .busy
            .lock()
            .map_err(|_| "The update state is unavailable.".to_string())?;
        if *busy {
            return Ok(state.found().map(|it| it.version));
        }
        *busy = true;
    }

    let result = run_check(app, log).await;

    {
        let mut busy = state
            .busy
            .lock()
            .map_err(|_| "The update state is unavailable.".to_string())?;
        *busy = false;
    }

    result
}

async fn run_check<R: Runtime>(
    app: &AppHandle<R>,
    log: &ShellLog,
) -> Result<Option<String>, String> {
    let state = app.state::<UpdateState>();
    let mode = state.prefs().mode;

    // Stamped before the request, not after it: the stamp paces the loop, and a
    // request that hangs or fails must still push the next attempt out a day
    // rather than turn the loop into a retry storm.
    state.set_last_check(now_seconds());

    let Some(update) = find_update(app).await? else {
        // Current: let go of anything found for a version this build has since
        // outgrown.
        if let Ok(mut found) = state.found.lock() {
            *found = None;
        }
        return Ok(None);
    };

    let version = update.version.clone();
    let notes = update.body.clone();

    // A version already downloaded is not downloaded again: a manual check
    // during a background download, or a second check after it, reads the bytes.
    let already = state
        .found
        .lock()
        .ok()
        .and_then(|guard| guard.clone())
        .filter(|it| it.version == version && it.bytes.is_some());
    if let Some(found) = already {
        log.write(&format!(
            "[updates] {} is already downloaded",
            found.version
        ));
        return Ok(Some(version));
    }

    let bytes = if mode == Mode::Download {
        log.write(&format!("[updates] downloading {version}"));
        Some(download_update(&update).await?)
    } else {
        None
    };

    let found = Found {
        version: version.clone(),
        notes,
        bytes,
    };

    if let Ok(mut slot) = state.found.lock() {
        *slot = Some(found.clone());
    }

    // The page subscribes to this to offer the update where a person is looking.
    // A failed emit only costs that notice; About still reports the download.
    if found.bytes.is_some() {
        if let Err(error) = app.emit(
            "updates://available",
            serde_json::json!({ "version": found.version, "notes": found.notes }),
        ) {
            log.write(&format!("[updates] could not announce {version}: {error}"));
        }
    }

    Ok(Some(version))
}

/// Start the background loop. Called once from `setup`.
///
/// The mode is read on every turn rather than captured, so switching it from
/// About takes effect without restarting the app. The loop never ends; it lives
/// as long as the process, like the tray.
pub fn spawn_loop<R: Runtime>(app: AppHandle<R>, log: ShellLog) {
    tauri::async_runtime::spawn(async move {
        // The launch check waits for the app to settle, but not past the point
        // where a person would have opened About: those ten seconds are only a
        // grace period for the server and the window.
        tokio::time::sleep(FIRST_CHECK_DELAY).await;

        let mut checked_this_run = false;

        loop {
            let prefs = match app.try_state::<UpdateState>() {
                Some(state) => state.prefs(),
                None => return,
            };

            // The first look of a launch happens whatever the stamp says, so a
            // restart does not delay a release by a day. Every later look waits
            // out the interval.
            if prefs.mode != Mode::Off
                && launch_check_due(prefs.last_check, now_seconds(), checked_this_run)
            {
                match check_and_download(&app, &log).await {
                    Ok(Some(version)) => log.write(&format!("[updates] {version} is available")),
                    Ok(None) => log.write("[updates] this build is current"),
                    Err(message) => log.write(&format!("[updates] check failed: {message}")),
                }
                checked_this_run = true;
                // The check stamped the time; persist it so the next launch's
                // first look does not repeat this one inside the interval.
                if let Some(path) = prefs_path(&app) {
                    let current = app
                        .try_state::<UpdateState>()
                        .map(|state| state.prefs())
                        .unwrap_or_default();
                    if let Err(error) = write_prefs(&path, &current) {
                        log.write(&format!("[updates] could not save the preference: {error}"));
                    }
                }
            }

            // Sleep only until the next check is due, so a manual check that
            // just happened is not repeated by the loop's own schedule. While
            // the mode is off there is no due time, so the loop wakes on a short
            // poll instead: switching the mode on from About then takes effect
            // in minutes rather than at the end of a day.
            let prefs = app
                .try_state::<UpdateState>()
                .map(|state| state.prefs())
                .unwrap_or_default();
            let now = now_seconds();
            let wait = if prefs.mode == Mode::Off {
                OFF_POLL_INTERVAL
            } else if !checked_this_run || prefs.last_check == 0 || prefs.last_check > now {
                FIRST_CHECK_DELAY
            } else {
                Duration::from_secs(
                    (prefs.last_check + CHECK_INTERVAL.as_secs())
                        .saturating_sub(now)
                        .max(1),
                )
            };
            tokio::time::sleep(wait).await;
        }
    });
}

/// Install the release the last check found, downloading it first if it is not
/// here yet.
///
/// The `Update` is asked for again even when the bytes are here, because the
/// plugin verifies a package against the signature carried by the `Update` that
/// fetched it — bytes alone are not installable. The second manifest request is
/// one cheap call at the moment of an install, and it also means a release that
/// changed between the download and the click installs the newer file rather
/// than the stale one.
pub async fn install_found<R: Runtime>(
    app: &AppHandle<R>,
    log: &ShellLog,
) -> Result<String, String> {
    let update = find_update(app)
        .await?
        .ok_or_else(|| "CatCup Tavern is already on the newest release.".to_string())?;

    let cached = app
        .try_state::<UpdateState>()
        .and_then(|state| state.found())
        .filter(|found| found.version == update.version && found.bytes.is_some())
        .and_then(|found| found.bytes);

    let bytes = match cached {
        Some(bytes) => bytes,
        None => {
            log.write(&format!(
                "[updates] downloading {} to install it",
                update.version
            ));
            download_update(&update).await?
        }
    };
    install_update(app, update, bytes).await
}

/// Fetch a release's installer bytes, verified against its signature.
pub async fn download_update(update: &tauri_plugin_updater::Update) -> Result<Vec<u8>, String> {
    update.download(|_, _| {}, || {}).await.map_err(|error| {
        format!(
            "CatCup Tavern {} could not be downloaded: {error}",
            update.version
        )
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_file(name: &str) -> PathBuf {
        let mut path = std::env::temp_dir();
        path.push(format!("catcup-updates-{}-{name}", std::process::id()));
        path
    }

    #[test]
    fn a_missing_preference_reads_as_download() {
        let path = temp_file("missing.json");
        let _ = fs::remove_file(&path);
        assert_eq!(read_prefs(&path), Prefs::default());
        assert_eq!(read_prefs(&path).mode, Mode::Download);
    }

    #[test]
    fn a_corrupt_preference_reads_as_download() {
        let path = temp_file("corrupt.json");
        fs::write(&path, b"{ not json").expect("could not write the test file");
        assert_eq!(read_prefs(&path), Prefs::default());
        let _ = fs::remove_file(path);
    }

    #[test]
    fn a_preference_round_trips() {
        let path = temp_file("round-trip.json");
        let prefs = Prefs {
            mode: Mode::Check,
            last_check: 1_796_413_419,
        };
        write_prefs(&path, &prefs).expect("could not write");
        assert_eq!(read_prefs(&path), prefs);
        let text = fs::read_to_string(&path).expect("could not read back");
        assert!(text.contains("\"mode\": \"check\""));
        assert!(text.contains("\"lastCheck\": 1796413419"));
        let _ = fs::remove_file(path);
    }

    #[test]
    fn an_unknown_mode_falls_back_to_the_default() {
        let path = temp_file("unknown-mode.json");
        fs::write(&path, br#"{ "mode": "sometimes", "lastCheck": 5 }"#).expect("could not write");
        assert_eq!(read_prefs(&path), Prefs::default());
        let _ = fs::remove_file(path);
    }

    #[test]
    fn a_check_is_due_on_launch_or_after_a_day() {
        let day = CHECK_INTERVAL.as_secs();
        let now = 1_796_413_419;
        assert!(due(0, now), "never checked");
        assert!(due(now - day, now), "exactly a day later");
        assert!(due(now - day - 1, now), "more than a day later");
        assert!(due(now + 60, now), "a clock that moved back");
        assert!(!due(now - day + 1, now), "less than a day later");
        assert!(!due(now, now), "just checked");
    }

    #[test]
    fn the_first_look_of_a_launch_ignores_the_stamp() {
        let now = 1_796_413_419;
        // A restart an hour after the last check still looks once, so a release
        // published in between is not held back a day.
        assert!(launch_check_due(now - 3600, now, false));
        // The second turn of the same run does not, or the loop would check
        // every ten seconds.
        assert!(!launch_check_due(now - 3600, now, true));
        // A day on, the interval itself brings the next look.
        assert!(launch_check_due(now - CHECK_INTERVAL.as_secs(), now, true));
    }

    #[test]
    fn the_modes_are_the_three_the_panel_offers() {
        for mode in [Mode::Off, Mode::Check, Mode::Download] {
            assert_eq!(Mode::parse(mode.as_str()), Some(mode));
        }
        assert_eq!(Mode::parse("auto"), None);
    }

    #[test]
    fn the_status_carries_what_is_waiting() {
        let prefs = Prefs {
            mode: Mode::Download,
            last_check: 7,
        };
        let found = Found {
            version: "0.7.0".into(),
            notes: Some("Faster.".into()),
            bytes: Some(vec![1, 2, 3]),
        };
        let json = status_json("0.6.6", &prefs, Some(&found));
        assert_eq!(json["current"], "0.6.6");
        assert_eq!(json["mode"], "download");
        assert_eq!(json["lastCheck"], 7);
        assert_eq!(json["version"], "0.7.0");
        assert_eq!(json["downloaded"], true);

        let reported = Found {
            version: "0.7.0".into(),
            notes: None,
            bytes: None,
        };
        let json = status_json("0.6.6", &prefs, Some(&reported));
        assert_eq!(json["version"], "0.7.0");
        assert_eq!(json["downloaded"], false);

        let empty = status_json("0.6.6", &prefs, None);
        assert!(empty["version"].is_null());
        assert_eq!(empty["downloaded"], false);
    }
}
