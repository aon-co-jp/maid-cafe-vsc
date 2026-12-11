//! maid-cafe-vsc の純粋な部品(VS Code にも Node にも依存しない)。WASM として拡張から呼ぶ。
//! Pure parts of maid-cafe-vsc, compiled to WASM and called from the extension.
use quick_xml::events::Event;
use quick_xml::Reader;
use std::io::Read;
use wasm_bindgen::prelude::*;

/// docx(zip)の word/document.xml から本文を取り出す。段落ごとに改行。壊れた入力は Err。
pub fn docx_to_text(bytes: &[u8]) -> Result<String, String> {
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(|e| format!("not a zip: {e}"))?;
    let mut f = zip.by_name("word/document.xml").map_err(|_| "word/document.xml not found".to_string())?;
    if f.size() > 64 * 1024 * 1024 {
        return Err("document.xml too large".into());
    }
    let mut xml = String::new();
    f.take(64 * 1024 * 1024).read_to_string(&mut xml).map_err(|e| e.to_string())?;
    let mut r = Reader::from_str(&xml);
    let (mut out, mut in_t) = (String::new(), false);
    loop {
        match r.read_event() {
            Ok(Event::Start(e)) if e.name().as_ref() == b"w:t" => in_t = true,
            Ok(Event::End(e)) if e.name().as_ref() == b"w:t" => in_t = false,
            Ok(Event::End(e)) if e.name().as_ref() == b"w:p" => out.push('\n'),
            Ok(Event::Empty(e)) if matches!(e.name().as_ref(), b"w:tab") => out.push('\t'),
            Ok(Event::Empty(e)) if matches!(e.name().as_ref(), b"w:br") => out.push('\n'),
            Ok(Event::Text(t)) if in_t => out.push_str(&t.decode().map_err(|e| e.to_string())?),
            // quick-xml 0.38 以降、&amp; などは別イベントで届く
            Ok(Event::GeneralRef(r)) if in_t => {
                if let Some(c) = r.resolve_char_ref().map_err(|e| e.to_string())? {
                    out.push(c);
                } else {
                    let name = r.decode().map_err(|e| e.to_string())?;
                    out.push_str(quick_xml::escape::resolve_predefined_entity(&name).ok_or("unknown entity")?);
                }
            }
            Ok(Event::Eof) => break,
            Err(e) => return Err(format!("xml: {e}")),
            _ => {}
        }
    }
    Ok(out.trim_end().to_string() + "\n")
}

#[wasm_bindgen]
pub fn docx_text(bytes: &[u8]) -> Result<String, JsError> {
    docx_to_text(bytes).map_err(|e| JsError::new(&e))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_non_zip() {
        assert!(docx_to_text(b"hello").is_err());
    }
    #[test]
    fn reads_fixture_docx() {
        let b = std::fs::read("../test/vscode/fixture/spec.docx").unwrap();
        let t = docx_to_text(&b).unwrap();
        assert!(!t.trim().is_empty());
        println!("{t}");
    }
}

#[cfg(test)]
mod entity_tests {
    use std::io::Write;
    #[test]
    fn keeps_entities() {
        let mut z = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        z.start_file("word/document.xml", zip::write::SimpleFileOptions::default()).unwrap();
        z.write_all(b"<w:p><w:r><w:t>A &amp; B &lt;C&gt; &#x3042;</w:t></w:r></w:p>").unwrap();
        let b = z.finish().unwrap().into_inner();
        assert_eq!(super::docx_to_text(&b).unwrap(), "A & B <C> \u{3042}\n");
    }
}

/// PDF から文章を取り出す(文字が無ければ空文字。OCR は呼び出し側)。
pub fn pdf_to_text(bytes: &[u8]) -> Result<String, String> {
    pdf_extract::extract_text_from_mem(bytes).map_err(|e| format!("pdf: {e}"))
}

#[wasm_bindgen]
pub fn pdf_text(bytes: &[u8]) -> Result<String, JsError> {
    pdf_to_text(bytes).map_err(|e| JsError::new(&e))
}

#[cfg(test)]
mod pdf_tests {
    #[test]
    fn reads_fixture_pdf_and_rejects_garbage() {
        let b = std::fs::read("../test/vscode/fixture/spec.pdf").unwrap();
        let t = super::pdf_to_text(&b).unwrap();
        println!("PDF: {t:?}");
        assert!(!t.trim().is_empty());
        assert!(super::pdf_to_text(b"not a pdf").is_err());
    }
}
