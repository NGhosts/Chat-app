#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod state;
mod tools;

use state::{AppState, ChatMessage, Settings};
use tauri::{AppHandle, Manager};

fn load_state(app: &AppHandle) -> AppState {
    let dir = app
        .path()
        .app_data_dir()
        .expect("app data dir");
    std::fs::create_dir_all(&dir).expect("create app data dir");
    AppState::load(dir)
}

#[tauri::command]
fn get_settings(state: tauri::State<AppState>) -> Settings {
    state.settings.lock().unwrap().clone()
}

#[tauri::command]
fn save_settings(state: tauri::State<AppState>, settings: Settings) -> Result<(), String> {
    state.save_settings(&settings)
}

#[tauri::command]
fn pick_folder() -> Option<String> {
    rfd::FileDialog::new().pick_folder().map(|p| p.display().to_string())
}

#[tauri::command]
fn pick_image() -> Option<String> {
    rfd::FileDialog::new()
        .add_filter("Afbeeldingen", &["jpg", "jpeg", "png", "bmp"])
        .pick_file()
        .map(|p| p.display().to_string())
}

#[tauri::command]
fn list_files(state: tauri::State<AppState>, folder: String) -> Result<Vec<String>, String> {
    let settings = state.settings.lock().unwrap().clone();
    tools::list_files(&settings, &folder)
}

#[tauri::command]
fn read_file(state: tauri::State<AppState>, path: String) -> Result<String, String> {
    let settings = state.settings.lock().unwrap().clone();
    tools::read_file(&settings, &path)
}

#[tauri::command]
fn set_wallpaper(path: String) -> Result<(), String> {
    tools::set_wallpaper(&path)
}

#[tauri::command]
fn load_history(state: tauri::State<AppState>) -> Vec<ChatMessage> {
    state.history.lock().unwrap().clone()
}

#[tauri::command]
fn save_history(state: tauri::State<AppState>, history: Vec<ChatMessage>) -> Result<(), String> {
    state.save_history(&history)
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            app.manage(load_state(app.handle()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            pick_folder,
            pick_image,
            list_files,
            read_file,
            set_wallpaper,
            load_history,
            save_history,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
