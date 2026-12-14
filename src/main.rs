#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod document;

use rfd::AsyncFileDialog;
use std::path::PathBuf;
use tauri::{Emitter, Manager};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
};
use windows_core::Interface;

#[tauri::command]
fn initial_paths() -> Vec<PathBuf> {
    std::env::args_os().skip(1).map(PathBuf::from).collect()
}

#[tauri::command]
async fn pick(window: tauri::Window) -> Vec<PathBuf> {
    AsyncFileDialog::new()
        .set_parent(&window)
        .set_title("Abrir en Notir")
        .add_filter("Markdown y texto", &["md", "markdown", "txt"])
        .pick_files()
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|f| f.path().to_owned())
        .collect()
}

#[tauri::command]
async fn destination(
    window: tauri::Window,
    name: String,
    directory: Option<PathBuf>,
    markdown: bool,
) -> Option<PathBuf> {
    let dialog = AsyncFileDialog::new()
        .set_parent(&window)
        .set_title("Guardar como")
        .set_file_name(name);
    let dialog = if let Some(dir) = directory {
        dialog.set_directory(dir)
    } else {
        dialog
    };
    let dialog = if markdown {
        dialog
            .add_filter("Markdown", &["md", "markdown"])
            .add_filter("Texto", &["txt"])
    } else {
        dialog
            .add_filter("Texto", &["txt"])
            .add_filter("Markdown", &["md", "markdown"])
    };
    dialog.save_file().await.map(|f| f.path().to_owned())
}

#[tauri::command]
fn copy_text(text: String) -> Result<(), String> {
    clipboard_win::set_clipboard_string(&text).map_err(|_| "No se pudo copiar.".into())
}

#[tauri::command]
fn paste_text() -> Result<String, String> {
    clipboard_win::get_clipboard_string()
        .map_err(|_| "No hay texto disponible en el portapapeles.".into())
}

#[tauri::command]
fn browse(url: String) -> Result<(), String> {
    let url = tauri::Url::parse(&url).map_err(|_| "Enlace no válido.")?;
    if !matches!(url.scheme(), "https" | "http") {
        return Err("Solo se pueden abrir enlaces web.".into());
    }
    std::process::Command::new("explorer.exe")
        .arg(url.as_str())
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Focused(active) = event {
                let level = if *active {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                };
                if let Some(view) = window.get_webview_window("main") {
                    // WebView2 COM calls must stay on the UI thread. Older runtimes lack v19.
                    let _ = view.with_webview(move |view| unsafe {
                        if let Ok(core) = view
                            .controller()
                            .CoreWebView2()
                            .and_then(|c| c.cast::<ICoreWebView2_19>())
                        {
                            let _ = core.SetMemoryUsageTargetLevel(level);
                        }
                    });
                }
            }
        })
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let files: Vec<_> = args
                    .iter()
                    .skip(1)
                    .map(|p| PathBuf::from(&cwd).join(p))
                    .collect();
                let _ = win.unminimize();
                let _ = win.set_focus();
                let _ = win.emit("open-files", files);
            }
        }))
        .invoke_handler(tauri::generate_handler![
            initial_paths,
            pick,
            destination,
            document::read_file,
            document::write_file,
            document::local_image,
            copy_text,
            paste_text,
            browse
        ])
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar Notir");
}
