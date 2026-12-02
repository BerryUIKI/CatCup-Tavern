fn main() {
    // `update_check` and `update_install` are the Settings → About update
    // button. Declaring them here is what writes the `allow-update-check` and
    // `allow-update-install` permissions the `about` capability names; without
    // this the build fails on an unknown permission identifier rather than the
    // page failing at runtime.
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["update_check", "update_install"]),
    ))
    .expect("failed to run tauri-build");
}
