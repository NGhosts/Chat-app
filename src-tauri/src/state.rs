use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Settings {
    pub api_key: String,
    pub allowed_folders: Vec<String>,
    pub library_folder: String,
    pub wallpaper_cycle_enabled: bool,
    pub wallpaper_cycle_interval: u32,
    pub preapproved_read_files: bool,
    pub preapproved_set_wallpaper: bool,
    pub wallpaper_locked: bool,
    pub startup_wallpaper: String,
    pub personality: String,
    pub theme_bg_color: String,
    pub theme_bg_image: String,
    pub mode: String,
    pub proactive_mocking: bool,
    pub active_conversation: String,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct ChatMessage {
    pub role: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub content: Option<serde_json::Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tool_calls: Option<serde_json::Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tool_call_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Conversation {
    pub id: String,
    pub name: String,
    pub created_at: u64,
    pub messages: Vec<ChatMessage>,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct ConversationMeta {
    pub id: String,
    pub name: String,
    pub created_at: u64,
}

pub struct AppState {
    pub settings: Mutex<Settings>,
    pub conversations: Mutex<Vec<Conversation>>,
    dir: PathBuf,
}

impl AppState {
    pub fn load(dir: PathBuf) -> Self {
        let settings: Settings = fs::read_to_string(dir.join("settings.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();

        let mut conversations: Vec<Conversation> = fs::read_to_string(dir.join("conversations.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();

        // Migreer oude history.json naar een eerste gesprek
        if conversations.is_empty() {
            if let Ok(old) = fs::read_to_string(dir.join("history.json")) {
                if let Ok(messages) = serde_json::from_str::<Vec<ChatMessage>>(&old) {
                    if !messages.is_empty() {
                        conversations.push(Conversation {
                            id: "1".to_string(),
                            name: "Gesprek 1".to_string(),
                            created_at: now_secs(),
                            messages,
                        });
                    }
                }
            }
        }
        if conversations.is_empty() {
            conversations.push(Conversation {
                id: "1".to_string(),
                name: "Nieuw gesprek".to_string(),
                created_at: now_secs(),
                messages: vec![],
            });
        }

        AppState {
            settings: Mutex::new(settings),
            conversations: Mutex::new(conversations),
            dir,
        }
    }

    pub fn save_settings(&self, settings: &Settings) -> Result<(), String> {
        let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
        fs::write(self.dir.join("settings.json"), json).map_err(|e| e.to_string())
    }

    pub fn save_conversations(&self, conversations: &[Conversation]) -> Result<(), String> {
        let json = serde_json::to_string_pretty(conversations).map_err(|e| e.to_string())?;
        fs::write(self.dir.join("conversations.json"), json).map_err(|e| e.to_string())
    }
}

pub fn now_secs() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

