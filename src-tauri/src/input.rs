#[cfg(target_os = "windows")]
mod imp {
    use enigo::{Direction, Enigo, Key, Keyboard, Mouse, Settings};

    pub fn move_mouse(x: i32, y: i32) -> Result<(), String> {
        let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
        enigo.move_mouse(x, y, enigo::Coordinate::Abs).map_err(|e| e.to_string())
    }

    pub fn click(button: &str) -> Result<(), String> {
        let btn = match button {
            "right" => enigo::Button::Right,
            "middle" => enigo::Button::Middle,
            _ => enigo::Button::Left,
        };
        let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
        enigo.button(btn, Direction::Click).map_err(|e| e.to_string())
    }

    pub fn type_text(text: &str) -> Result<(), String> {
        let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
        enigo.text(text).map_err(|e| e.to_string())
    }

    pub fn press_key(key: &str) -> Result<(), String> {
        let k = match key.to_lowercase().as_str() {
            "enter" | "return" => Key::Return,
            "esc" | "escape" => Key::Escape,
            "tab" => Key::Tab,
            "backspace" => Key::Backspace,
            "delete" => Key::Delete,
            "space" => Key::Space,
            "up" => Key::UpArrow,
            "down" => Key::DownArrow,
            "left" => Key::LeftArrow,
            "right" => Key::RightArrow,
            other => Key::Other(other.chars().next().map(|c| c as u32).unwrap_or(0)),
        };
        let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
        enigo.key(k, Direction::Click).map_err(|e| e.to_string())
    }

    pub fn screen_size() -> Result<(i32, i32), String> {
        let enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
        enigo.main_display().map_err(|e| e.to_string())
    }
}

#[cfg(target_os = "windows")]
pub use imp::*;

#[cfg(not(target_os = "windows"))]
pub fn move_mouse(_x: i32, _y: i32) -> Result<(), String> { Err("alleen Windows".into()) }
#[cfg(not(target_os = "windows"))]
pub fn click(_button: &str) -> Result<(), String> { Err("alleen Windows".into()) }
#[cfg(not(target_os = "windows"))]
pub fn type_text(_text: &str) -> Result<(), String> { Err("alleen Windows".into()) }
#[cfg(not(target_os = "windows"))]
pub fn press_key(_key: &str) -> Result<(), String> { Err("alleen Windows".into()) }
#[cfg(not(target_os = "windows"))]
pub fn screen_size() -> Result<(i32, i32), String> { Err("alleen Windows".into()) }
