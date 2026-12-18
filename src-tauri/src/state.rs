use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Settings {
    pub api_key: String,
    pub allowed_folders: Vec<String>,
    pub preapproved_read_files: bool,
    pub preapproved_set_wallpaper: bool,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct ChatMessage {
    pub role: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub content: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tool_calls: Option<serde_json::Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tool_call_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
}

pub struct AppState {
    pub settings: Mutex<Settings>,
    pub history: Mutex<Vec<ChatMessage>>,
    dir: PathBuf,
}

impl AppState {
    pub fn load(dir: PathBuf) -> Self {
        let settings = fs::read_to_string(dir.join("settings.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();
        let history = fs::read_to_string(dir.join("history.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();
        AppState {
            settings: Mutex::new(settings),
            history: Mutex::new(history),
            dir,
        }
    }

    pub fn save_settings(&self, settings: &Settings) -> Result<(), String> {
        let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
        fs::write(self.dir.join("settings.json"), json).map_err(|e| e.to_string())
    }

    pub fn save_history(&self, history: &[ChatMessage]) -> Result<(), String> {
        let json = serde_json::to_string_pretty(history).map_err(|e| e.to_string())?;
        fs::write(self.dir.join("history.json"), json).map_err(|e| e.to_string())
    }
}
