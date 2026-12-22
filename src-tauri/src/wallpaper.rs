#[cfg(target_os = "windows")]
mod imp {
    use std::path::Path;
    use std::process::Command;

    const WE_EXE: &str = r"C:\Program Files (x86)\Steam\steamapps\common\wallpaper_engine\wallpaper64.exe";

    fn we_path() -> Result<&'static str, String> {
        if Path::new(WE_EXE).exists() {
            Ok(WE_EXE)
        } else {
            Err("Wallpaper Engine niet gevonden op C:\\Program Files (x86)\\Steam\\steamapps\\common\\wallpaper_engine\\wallpaper64.exe".into())
        }
    }

    pub fn we_start() -> Result<(), String> {
        let exe = we_path()?;
        Command::new(exe).spawn().map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn we_stop() -> Result<(), String> {
        let status = Command::new("taskkill")
            .args(["/IM", "wallpaper64.exe", "/F"])
            .status()
            .map_err(|e| e.to_string())?;
        if status.success() { Ok(()) } else { Err("Wallpaper Engine proces niet beëindigd (draaide het al?)".into()) }
    }

    pub fn we_open(id: &str) -> Result<(), String> {
        if id.is_empty() || !id.chars().all(|c| c.is_ascii_digit()) {
            return Err("id moet een numerieke workshop-ID zijn".into());
        }
        let exe = we_path()?;
        Command::new(exe).arg(id).spawn().map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[cfg(target_os = "windows")]
pub use imp::*;

#[cfg(not(target_os = "windows"))]
pub fn we_start() -> Result<(), String> { Err("alleen Windows".into()) }
#[cfg(not(target_os = "windows"))]
pub fn we_stop() -> Result<(), String> { Err("alleen Windows".into()) }
#[cfg(not(target_os = "windows"))]
pub fn we_open(_id: &str) -> Result<(), String> { Err("alleen Windows".into()) }
