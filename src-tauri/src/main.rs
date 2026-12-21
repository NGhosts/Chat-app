#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod input;
mod state;
mod tools;
mod wallpaper;

use state::{now_secs, AppState, ChatMessage, Conversation, ConversationMeta, Settings};
use tauri::{AppHandle, Manager};

fn load_state(app: &AppHandle) -> AppState {
    let dir = app.path().app_data_dir().expect("app data dir");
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
fn pick_media() -> Option<String> {
    rfd::FileDialog::new()
        .add_filter("Media", &["jpg", "jpeg", "png", "gif", "webp", "bmp", "mp4", "mov", "webm", "mkv", "avi"])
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
fn read_image(state: tauri::State<AppState>, path: String) -> Result<String, String> {
    let settings = state.settings.lock().unwrap().clone();
    if !tools::is_within_allowed(&settings, &path)? {
        return Err("Afbeelding valt buiten de goedgekeurde mappen".into());
    }
    tools::read_image_data_url(&path)
}

#[tauri::command]
fn list_images(state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    let settings = state.settings.lock().unwrap().clone();
    tools::list_images(&settings)
}

#[tauri::command]
fn set_wallpaper(path: String) -> Result<(), String> {
    tools::set_wallpaper(&path)
}

#[tauri::command]
fn set_wallpaper_locked(locked: bool) -> Result<(), String> {
    tools::set_wallpaper_locked(locked)
}

#[tauri::command]
fn show_popup(text: String) -> Result<(), String> {
    tools::show_popup(&text)
}

#[tauri::command]
fn read_image_data_url(path: String) -> Result<String, String> {
    tools::read_image_data_url(&path)
}

#[tauri::command]
fn ui_move(x: i32, y: i32) -> Result<(), String> {
    input::move_mouse(x, y)
}

#[tauri::command]
fn ui_click(button: String) -> Result<(), String> {
    input::click(&button)
}

#[tauri::command]
fn ui_type(text: String) -> Result<(), String> {
    input::type_text(&text)
}

#[tauri::command]
fn ui_key(key: String) -> Result<(), String> {
    input::press_key(&key)
}

#[tauri::command]
fn ui_screen() -> Result<(i32, i32), String> {
    input::screen_size()
}

#[tauri::command]
fn ui_list_windows() -> Result<Vec<(String, isize)>, String> {
    input::list_windows()
}

#[tauri::command]
fn ui_focus_window(title: String) -> Result<String, String> {
    input::focus_window(&title)
}

#[tauri::command]
fn ui_screenshot() -> Result<String, String> {
    input::screenshot_data_url()
}

#[tauri::command]
fn ui_lock_mouse(locked: bool) -> Result<(), String> {
    input::set_mouse_locked(locked)
}

#[tauri::command]
fn set_approval_armed(armed: bool) -> Result<(), String> {
    input::set_approval_armed(armed)
}

#[tauri::command]
fn show_image_popup(app: AppHandle, image: String) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = if let Some(b64) = image.strip_prefix("data:") {
        let b64 = b64.split(',').nth(1).unwrap_or("");
        use base64::Engine;
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(b64)
            .map_err(|e| e.to_string())?;
        let p = dir.join("popup.png");
        std::fs::write(&p, bytes).map_err(|e| e.to_string())?;
        p.display().to_string()
    } else {
        image
    };
    let file_url = format!("file:///{}", path.replace('\\', "/"));
    let url = format!(
        "popup.html?src={}",
        urlencoding_encode(&file_url)
    );
    tauri::WebviewWindowBuilder::new(&app, "imgpopup", tauri::WebviewUrl::App(url.into()))
        .title("Foto")
        .decorations(false)
        .always_on_top(true)
        .inner_size(520.0, 420.0)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn urlencoding_encode(s: &str) -> String {
    let mut out = String::new();
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || b"-._~/?:=&".contains(&b) {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

#[tauri::command]
fn we_start() -> Result<(), String> {
    wallpaper::we_start()
}

#[tauri::command]
fn we_stop() -> Result<(), String> {
    wallpaper::we_stop()
}

#[tauri::command]
fn we_open(id: String) -> Result<(), String> {
    wallpaper::we_open(&id)
}

#[tauri::command]
fn list_conversations(state: tauri::State<AppState>) -> Vec<ConversationMeta> {
    state
        .conversations
        .lock()
        .unwrap()
        .iter()
        .map(|c| ConversationMeta {
            id: c.id.clone(),
            name: c.name.clone(),
            created_at: c.created_at,
        })
        .collect()
}

#[tauri::command]
fn create_conversation(state: tauri::State<AppState>, name: String) -> Result<String, String> {
    let mut convs = state.conversations.lock().unwrap();
    let id = (convs.len() + 1).to_string();
    convs.push(Conversation {
        id: id.clone(),
        name: if name.trim().is_empty() { "Nieuw gesprek".into() } else { name.trim().into() },
        created_at: now_secs(),
        messages: vec![],
    });
    let snapshot = convs.clone();
    drop(convs);
    state.save_conversations(&snapshot)?;
    Ok(id)
}

#[tauri::command]
fn rename_conversation(state: tauri::State<AppState>, id: String, name: String) -> Result<(), String> {
    let mut convs = state.conversations.lock().unwrap();
    let c = convs.iter_mut().find(|c| c.id == id).ok_or("Gesprek niet gevonden")?;
    c.name = name;
    let snapshot = convs.clone();
    drop(convs);
    state.save_conversations(&snapshot)
}

#[tauri::command]
fn delete_conversation(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    let mut convs = state.conversations.lock().unwrap();
    convs.retain(|c| c.id != id);
    if convs.is_empty() {
        convs.push(Conversation {
            id: "1".to_string(),
            name: "Nieuw gesprek".to_string(),
            created_at: now_secs(),
            messages: vec![],
        });
    }
    let snapshot = convs.clone();
    drop(convs);
    state.save_conversations(&snapshot)
}

#[tauri::command]
fn get_messages(state: tauri::State<AppState>, id: String) -> Vec<ChatMessage> {
    state
        .conversations
        .lock()
        .unwrap()
        .iter()
        .find(|c| c.id == id)
        .map(|c| c.messages.clone())
        .unwrap_or_default()
}

#[tauri::command]
fn save_messages(state: tauri::State<AppState>, id: String, messages: Vec<ChatMessage>) -> Result<(), String> {
    let mut convs = state.conversations.lock().unwrap();
    if let Some(c) = convs.iter_mut().find(|c| c.id == id) {
        c.messages = messages;
    }
    let snapshot = convs.clone();
    drop(convs);
    state.save_conversations(&snapshot)
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            input::set_app_handle(app.handle().clone());
            app.manage(load_state(app.handle()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            pick_folder,
            pick_image,
            pick_media,
            list_files,
            read_file,
            read_image,
            list_images,
            set_wallpaper,
            set_wallpaper_locked,
            show_popup,
            read_image_data_url,
            ui_move,
            ui_click,
            ui_type,
            ui_key,
            ui_screen,
            ui_list_windows,
            ui_focus_window,
            ui_screenshot,
            ui_lock_mouse,
            set_approval_armed,
            show_image_popup,
            we_start,
            we_stop,
            we_open,
            list_conversations,
            create_conversation,
            rename_conversation,
            delete_conversation,
            get_messages,
            save_messages,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
