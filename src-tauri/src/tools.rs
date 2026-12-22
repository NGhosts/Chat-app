use crate::state::Settings;
use std::fs;
use std::path::{Path, PathBuf};

const MAX_READ_BYTES: u64 = 1_000_000;
const MAX_LIST_ENTRIES: usize = 500;

fn canonical(path: &str) -> Result<PathBuf, String> {
    Path::new(path)
        .canonicalize()
        .map_err(|e| format!("Pad niet gevonden: {path} ({e})"))
}

pub fn is_within_allowed(settings: &Settings, path: &str) -> Result<bool, String> {
    let target = canonical(path)?;
    let mut folders = settings.allowed_folders.clone();
    if !settings.library_folder.is_empty() {
        folders.push(settings.library_folder.clone());
    }
    for folder in &folders {
        if let Ok(base) = canonical(folder) {
            if target.starts_with(&base) {
                return Ok(true);
            }
        }
    }
    Ok(false)
}

pub fn list_files(settings: &Settings, folder: &str) -> Result<Vec<String>, String> {
    let base = canonical(folder)?;
    if !is_within_allowed(settings, folder)? {
        return Err("Map valt buiten de goedgekeurde mappen".into());
    }
    let mut out = Vec::new();
    walk(&base, &base, &mut out)?;
    out.sort();
    out.truncate(MAX_LIST_ENTRIES);
    Ok(out)
}

fn walk(base: &Path, dir: &Path, out: &mut Vec<String>) -> Result<(), String> {
    if out.len() >= MAX_LIST_ENTRIES {
        return Ok(());
    }
    let entries = fs::read_dir(dir).map_err(|e| e.to_string())?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            walk(base, &path, out)?;
        } else if let Ok(rel) = path.strip_prefix(base) {
            out.push(rel.display().to_string());
        }
    }
    Ok(())
}

pub fn read_file(settings: &Settings, path: &str) -> Result<String, String> {
    if !is_within_allowed(settings, path)? {
        return Err("Bestand valt buiten de goedgekeurde mappen".into());
    }
    let meta = fs::metadata(path).map_err(|e| e.to_string())?;
    if meta.len() > MAX_READ_BYTES {
        return Err("Bestand is groter dan 1 MB".into());
    }
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

#[cfg(target_os = "windows")]
pub fn set_wallpaper(path: &str) -> Result<(), String> {
    let p = Path::new(path);
    let ext = p
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_default();
    if !["jpg", "jpeg", "png", "bmp"].contains(&ext.as_str()) {
        return Err("Alleen jpg, jpeg, png of bmp".into());
    }
    if !p.exists() {
        return Err("Bestand bestaat niet".into());
    }
    let ps = format!(
        "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class W {{\n \
         [DllImport(\"user32.dll\", SetLastError = true, CharSet = CharSet.Unicode)]\n \
         public static extern bool SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);\n \
         }}'; [W]::SystemParametersInfo(20, 0, '{}', 3)",
        path.replace('\'', "''")
    );
    let status = std::process::Command::new("powershell")
        .args(["-NoProfile", "-Command", &ps])
        .status()
        .map_err(|e| format!("PowerShell starten mislukt: {e}"))?;
    if status.success() {
        Ok(())
    } else {
        Err("Achtergrond wijzigen mislukt".into())
    }
}

#[cfg(not(target_os = "windows"))]
pub fn set_wallpaper(_path: &str) -> Result<(), String> {
    Err("Achtergrond wijzigen wordt alleen op Windows ondersteund".into())
}

const MAX_IMAGE_BYTES: u64 = 10_000_000;

pub fn list_images(settings: &Settings) -> Result<Vec<String>, String> {
    if settings.library_folder.is_empty() {
        return Err("Geen afbeeldingenbibliotheek ingesteld".into());
    }
    let dir = std::fs::canonicalize(&settings.library_folder).map_err(|e| e.to_string())?;
    let mut out = vec![];
    for entry in std::fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let p = entry.map_err(|e| e.to_string())?.path();
        if p.is_file() && is_image(&p) {
            out.push(p.display().to_string());
        }
    }
    out.sort();
    Ok(out)
}

fn is_image(p: &std::path::Path) -> bool {
    matches!(
        p.extension().and_then(|e| e.to_str()).map(|e| e.to_lowercase()).as_deref(),
        Some("jpg") | Some("jpeg") | Some("png") | Some("gif") | Some("webp") | Some("bmp")
    )
}

pub fn read_image_data_url(path: &str) -> Result<String, String> {
    let p = Path::new(path);
    let ext = p
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_default();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        _ => return Err("Alleen jpg, jpeg, png, gif, webp of bmp".into()),
    };
    let meta = fs::metadata(p).map_err(|e| e.to_string())?;
    if meta.len() > MAX_IMAGE_BYTES {
        return Err("Afbeelding is groter dan 10 MB".into());
    }
    let bytes = fs::read(p).map_err(|e| e.to_string())?;
    use base64::Engine;
    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Ok(format!("data:{mime};base64,{b64}"))
}

#[cfg(target_os = "windows")]
pub fn set_wallpaper_locked(locked: bool) -> Result<(), String> {
    let value = if locked { "1" } else { "0" };
    let status = std::process::Command::new("reg")
        .args([
            "add",
            "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\ActiveDesktop",
            "/v", "NoChangingWallPaper",
            "/t", "REG_DWORD",
            "/d", value,
            "/f",
        ])
        .status()
        .map_err(|e| format!("reg starten mislukt: {e}"))?;
    if status.success() {
        Ok(())
    } else {
        Err("Vergrendeling wijzigen mislukt".into())
    }
}

#[cfg(not(target_os = "windows"))]
pub fn set_wallpaper_locked(_locked: bool) -> Result<(), String> {
    Err("Vergrendeling wordt alleen op Windows ondersteund".into())
}

#[cfg(target_os = "windows")]
pub fn show_popup(text: &str) -> Result<(), String> {
    let safe = text.chars().take(500).collect::<String>().replace('\'', "''").replace('\n', " ");
    let ps = format!(
        "Add-Type -AssemblyName System.Windows.Forms; \
         [System.Windows.Forms.MessageBox]::Show('{}', 'Companion Chat', 'OK', 'Information') | Out-Null",
        safe
    );
    let status = std::process::Command::new("powershell")
        .args(["-NoProfile", "-Command", &ps])
        .status()
        .map_err(|e| format!("PowerShell starten mislukt: {e}"))?;
    if status.success() { Ok(()) } else { Err("Pop-up tonen mislukt".into()) }
}

#[cfg(not(target_os = "windows"))]
pub fn show_popup(_text: &str) -> Result<(), String> {
    Err("Pop-ups worden alleen op Windows ondersteund".into())
}
