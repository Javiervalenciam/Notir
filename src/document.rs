use encoding_rs::{UTF_16BE, UTF_16LE, WINDOWS_1252};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
};

#[derive(Serialize, Deserialize, Clone, Copy)]
enum Encoding {
    Utf8,
    Bom,
    Le,
    Be,
    Ansi,
}

#[derive(Serialize)]
pub struct Document {
    text: String,
    encoding: Encoding,
    eol: &'static str,
    version: String,
}

#[derive(Deserialize)]
pub struct Save {
    path: PathBuf,
    version: Option<String>,
    text: String,
    encoding: Encoding,
    eol: String,
}

fn validate(path: &Path) -> Result<(), String> {
    match path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase()
        .as_str()
    {
        "md" | "markdown" | "txt" => Ok(()),
        _ => Err("Selecciona un archivo .md, .markdown o .txt.".into()),
    }
}

fn version(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

fn decode(bytes: &[u8]) -> Result<Document, String> {
    let invalid = "El archivo contiene texto dañado o una codificación no compatible.";
    let (text, encoding) = match bytes {
        [0xff, 0xfe, rest @ ..] | [0xfe, 0xff, rest @ ..] => {
            let (codec, kind) = if bytes[0] == 0xff {
                (UTF_16LE, Encoding::Le)
            } else {
                (UTF_16BE, Encoding::Be)
            };
            let text = codec
                .decode_without_bom_handling_and_without_replacement(rest)
                .ok_or(invalid)?;
            (text.into_owned(), kind)
        }
        [0xef, 0xbb, 0xbf, rest @ ..] => (
            std::str::from_utf8(rest).map_err(|_| invalid)?.to_owned(),
            Encoding::Bom,
        ),
        _ => match std::str::from_utf8(bytes) {
            Ok(text) => (text.to_owned(), Encoding::Utf8),
            Err(_) => (WINDOWS_1252.decode(bytes).0.into_owned(), Encoding::Ansi),
        },
    };
    if text.contains('\0') {
        return Err("Este archivo parece binario.".into());
    }
    let eol = match text.find(['\r', '\n']) {
        Some(i) if text[i..].starts_with("\r\n") => "CRLF",
        Some(i) if text[i..].starts_with('\r') => "CR",
        Some(_) => "LF",
        None => "CRLF",
    };
    Ok(Document {
        text,
        encoding,
        eol,
        version: version(bytes),
    })
}

fn encode(file: &Save) -> Result<Vec<u8>, String> {
    let text = match file.eol.as_str() {
        "CRLF" => file.text.replace('\n', "\r\n"),
        "CR" => file.text.replace('\n', "\r"),
        _ => file.text.clone(),
    };
    Ok(match file.encoding {
        Encoding::Utf8 => text.into_bytes(),
        Encoding::Bom => [b"\xef\xbb\xbf", text.as_bytes()].concat(),
        Encoding::Le | Encoding::Be => {
            let mut bytes = Vec::with_capacity(text.len() * 2 + 2);
            for ch in std::iter::once(0xfeff).chain(text.encode_utf16()) {
                bytes.extend(if matches!(file.encoding, Encoding::Le) {
                    ch.to_le_bytes()
                } else {
                    ch.to_be_bytes()
                });
            }
            bytes
        }
        Encoding::Ansi => {
            let (bytes, _, errors) = WINDOWS_1252.encode(&text);
            if errors {
                return Err("Hay caracteres incompatibles con Windows-1252. Selecciona UTF-8 en la barra inferior y vuelve a guardar.".into());
            }
            bytes.into_owned()
        }
    })
}

fn save(file: Save) -> Result<String, String> {
    validate(&file.path)?;
    let bytes = encode(&file)?;
    let mut temp = tempfile::NamedTempFile::new_in(file.path.parent().unwrap_or(Path::new(".")))
        .map_err(|e| e.to_string())?;
    temp.write_all(&bytes)
        .and_then(|_| temp.as_file().sync_all())
        .map_err(|e| e.to_string())?;
    if let Some(expected) = file.version {
        let current = fs::read(&file.path)
            .map_err(|_| "El archivo ya no está disponible. Usa Guardar como.")?;
        if version(&current) != expected {
            return Err(
                "Otro programa modificó el archivo. Usa Guardar como para conservar ambos textos."
                    .into(),
            );
        }
    }
    temp.persist(file.path).map_err(|e| e.error.to_string())?;
    Ok(version(&bytes))
}

#[tauri::command]
pub async fn read_file(path: PathBuf) -> Result<Document, String> {
    tauri::async_runtime::spawn_blocking(move || {
        validate(&path)?;
        decode(&fs::read(path).map_err(|e| e.to_string())?)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn write_file(file: Save) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || save(file))
        .await
        .map_err(|e| e.to_string())?
}

fn image_path(path: &Path, relative: &Path) -> Option<PathBuf> {
    validate(path).ok()?;
    if relative.has_root() || relative.to_str()?.contains(':') {
        return None;
    }
    let folder = path.canonicalize().ok()?.parent()?.to_owned();
    let image = folder.join(relative).canonicalize().ok()?;
    let ext = image.extension()?.to_str()?.to_lowercase();
    (image.starts_with(folder) && matches!(ext.as_str(), "jpg" | "jpeg" | "png" | "gif" | "webp"))
        .then_some(image)
}

#[tauri::command]
pub async fn local_image(path: PathBuf, relative: PathBuf) -> Result<tauri::ipc::Response, ()> {
    tauri::async_runtime::spawn_blocking(move || {
        let image = image_path(&path, &relative).ok_or(())?;
        if image.metadata().map_err(|_| ())?.len() > 12 * 1024 * 1024 {
            return Err(());
        }
        fs::read(image)
            .map(tauri::ipc::Response::new)
            .map_err(|_| ())
    })
    .await
    .map_err(|_| ())?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(path: PathBuf) -> Save {
        Save {
            path,
            version: None,
            text: "Café\nmañana\n".into(),
            encoding: Encoding::Utf8,
            eol: "CRLF".into(),
        }
    }

    #[test]
    fn images_stay_in_document_folder() {
        let dir = tempfile::tempdir().unwrap();
        let sub = dir.path().join("notas");
        fs::create_dir(&sub).unwrap();
        let path = sub.join("a.md");
        for file in [
            path.clone(),
            sub.join("foto.png"),
            dir.path().join("otra.png"),
        ] {
            fs::write(file, "").unwrap();
        }
        assert!(image_path(&path, Path::new("foto.png")).is_some());
        assert!(image_path(&path, Path::new("../otra.png")).is_none());
        assert!(image_path(&path, Path::new("a.md")).is_none());
        assert!(image_path(&path, Path::new("https://example.org/foto.png")).is_none());
    }

    #[test]
    fn round_trip() {
        for encoding in [
            Encoding::Utf8,
            Encoding::Bom,
            Encoding::Le,
            Encoding::Be,
            Encoding::Ansi,
        ] {
            for (eol, sep) in [("CRLF", "\r\n"), ("LF", "\n"), ("CR", "\r")] {
                let file = Save {
                    encoding,
                    eol: eol.into(),
                    ..sample("a.md".into())
                };
                let data = encode(&file).unwrap();
                let opened = decode(&data).unwrap();
                assert_eq!(opened.text, file.text.replace('\n', sep));
                assert_eq!(opened.eol, eol);
                assert_eq!(
                    encode(&Save {
                        encoding: opened.encoding,
                        ..file
                    })
                    .unwrap(),
                    data
                );
            }
        }
    }

    #[test]
    fn rejects_lossy_conversions() {
        assert!(decode(b"a\0b").is_err());
        assert!(decode(b"\xff\xfe\x01").is_err());
        assert!(encode(&Save {
            encoding: Encoding::Ansi,
            text: "🌙".into(),
            ..sample("a.txt".into())
        })
        .is_err());
    }

    #[test]
    fn saves_and_detects_conflicts() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("día.md");
        let v = save(sample(path.clone())).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "Café\r\nmañana\r\n");
        let next = save(Save {
            version: Some(v),
            text: "🌙".into(),
            ..sample(path.clone())
        })
        .unwrap();
        fs::write(&path, "externo").unwrap();
        assert!(save(Save {
            version: Some(next),
            ..sample(path.clone())
        })
        .is_err());
        assert_eq!(fs::read_to_string(path).unwrap(), "externo");
        assert!(save(sample(dir.path().join("otro.exe"))).is_err());
    }
}
