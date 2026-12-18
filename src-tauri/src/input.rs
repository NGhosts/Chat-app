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

    pub fn list_windows() -> Result<Vec<(String, isize)>, String> {
        use windows_sys::Win32::Foundation::HWND;
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            EnumWindows, GetWindowTextLengthW, GetWindowTextW, IsWindowVisible,
        };
        unsafe {
            let mut titles: Vec<(String, isize)> = Vec::new();
            let ptr = &mut titles as *mut Vec<(String, isize)> as isize;
            unsafe extern "system" fn cb(hwnd: HWND, lparam: isize) -> i32 {
                let titles = &mut *(lparam as *mut Vec<(String, isize)>);
                if IsWindowVisible(hwnd) != 0 {
                    let len = GetWindowTextLengthW(hwnd) as usize;
                    if len > 0 {
                        let mut buf = vec![0u16; len + 1];
                        GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32);
                        let title = String::from_utf16_lossy(&buf[..len]);
                        if !title.trim().is_empty() {
                            titles.push((title, hwnd as isize));
                        }
                    }
                }
                1
            }
            EnumWindows(Some(cb), ptr);
            Ok(titles)
        }
    }

    pub fn screenshot_data_url() -> Result<String, String> {
        use base64::Engine;
        let screens = screenshots::Screen::all().map_err(|e| e.to_string())?;
        if screens.is_empty() {
            return Err("Geen scherm gevonden".into());
        }
        let shot = screens[0].capture().map_err(|e| e.to_string())?;
        let raw = shot.raw().clone();
        let (w, h) = (shot.width() as u32, shot.height() as u32);
        let img = image::RgbaImage::from_raw(w, h, raw).ok_or("decode mislukt")?;
        let max_w = 1280u32;
        let img = if w > max_w {
            let new_h = (h as u64 * max_w as u64 / w as u64) as u32;
            image::imageops::resize(&img, max_w, new_h, image::imageops::FilterType::Triangle)
        } else {
            img
        };
        let mut buf: Vec<u8> = Vec::new();
        img.write_to(&mut std::io::Cursor::new(&mut buf), image::ImageFormat::Png)
            .map_err(|e| e.to_string())?;
        Ok(format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(&buf)))
    }

    pub fn focus_window(query: &str) -> Result<String, String> {
        use windows_sys::Win32::Foundation::HWND;
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            SetForegroundWindow, ShowWindow, SW_RESTORE,
        };
        let q = query.to_lowercase();
        let wins = list_windows()?;
        let found = wins
            .iter()
            .find(|(t, _)| t.to_lowercase().contains(&q))
            .ok_or_else(|| format!("Geen venster gevonden met '{query}'"))?;
        unsafe {
            let hwnd = found.1 as HWND;
            ShowWindow(hwnd, SW_RESTORE);
            SetForegroundWindow(hwnd);
        }
        Ok(found.0.clone())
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
#[cfg(not(target_os = "windows"))]
pub fn list_windows() -> Result<Vec<(String, isize)>, String> { Err("alleen Windows".into()) }
#[cfg(not(target_os = "windows"))]
pub fn focus_window(_query: &str) -> Result<String, String> { Err("alleen Windows".into()) }
#[cfg(not(target_os = "windows"))]
pub fn screenshot_data_url() -> Result<String, String> { Err("alleen Windows".into()) }
