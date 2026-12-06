fn main() {
    // The update commands are Settings → About's panel and the automatic check
    // behind it. Declaring them here is what writes the `allow-update-*`
    // permissions the `about` capability names; without this the build fails on
    // an unknown permission identifier rather than the page failing at runtime.
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "update_status",
            "update_check",
            "update_install",
            "update_set_mode",
        ]),
    ))
    .expect("failed to run tauri-build");
}
