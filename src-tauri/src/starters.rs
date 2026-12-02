//! Starter DESIGN.md files. The web view cannot make web requests and there is no HTTP client in
//! Rust, so the bundled `design-md-starters.mjs` does the fetching under Node. Nothing here takes
//! the run lock.
use crate::node::{self, hide_window};
use crate::projects::{create_design_md, project_dir, DESIGN_FILE};
use serde::{Deserialize, Serialize};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

const HELPER: &str = "design-md-starters.mjs";
// The helper stops its own request after 15 s; this only guards against a hung process.
const HELPER_TIMEOUT: Duration = Duration::from_secs(30);
const MAX_OUTPUT: usize = 1024 * 1024;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Starter {
    pub id: String,
    pub name: String,
    pub label: String,
    pub source: String,
    pub license: String,
    pub sha: String,
}

fn node_for(node_path: Option<&str>) -> Result<PathBuf, String> {
    node::detect(node_path).map(|info| PathBuf::from(info.path))
}

/// Runs the helper and returns its stdout. A failure is the helper's own message when it gave one.
fn run_helper(
    node: &Path,
    script: &Path,
    args: &[&str],
    timeout: Duration,
) -> Result<Vec<u8>, String> {
    if !script.is_file() {
        return Err("The starter helper was not found. Reinstall Design Steering.".into());
    }
    let mut command = Command::new(node);
    command
        .arg(script)
        .args(args)
        .env_remove("FIGMA_TOKEN")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    hide_window(&mut command);
    let mut child = command
        .spawn()
        .map_err(|error| format!("Could not start Node: {error}"))?;

    fn drain<R: Read + Send + 'static>(mut stream: R) -> std::thread::JoinHandle<(Vec<u8>, bool)> {
        std::thread::spawn(move || {
            let mut kept = Vec::new();
            let mut overflow = false;
            let mut chunk = [0u8; 16 * 1024];
            loop {
                match stream.read(&mut chunk) {
                    Ok(0) | Err(_) => break,
                    Ok(count) if kept.len() + count > MAX_OUTPUT => overflow = true,
                    Ok(count) => kept.extend_from_slice(&chunk[..count]),
                }
            }
            (kept, overflow)
        })
    }
    let stdout = drain(child.stdout.take().expect("stdout is piped"));
    let stderr = drain(child.stderr.take().expect("stderr is piped"));

    let deadline = Instant::now() + timeout;
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break Some(status),
            Ok(None) if Instant::now() >= deadline => {
                let _ = child.kill();
                let _ = child.wait();
                break None;
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(10)),
            Err(error) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(format!("The starter helper failed: {error}"));
            }
        }
    };
    let (bytes, overflow) = stdout.join().unwrap_or_default();
    let (errors, _) = stderr.join().unwrap_or_default();
    let Some(status) = status else {
        return Err("The starter helper took too long and was stopped.".into());
    };
    if !status.success() {
        let message = String::from_utf8_lossy(&errors);
        let message = message.trim();
        return Err(if message.is_empty() {
            "The starter helper stopped with an error.".into()
        } else {
            message.chars().take(300).collect()
        });
    }
    if overflow {
        return Err("The starter helper produced more output than the app accepts.".into());
    }
    Ok(bytes)
}

pub fn list_starters(node_path: Option<&str>, scripts_dir: &Path) -> Result<Vec<Starter>, String> {
    let node = node_for(node_path)?;
    list_with(&node, &scripts_dir.join(HELPER))
}

fn list_with(node: &Path, script: &Path) -> Result<Vec<Starter>, String> {
    let bytes = run_helper(node, script, &["list"], HELPER_TIMEOUT)?;
    serde_json::from_slice(&bytes).map_err(|_| "The starter list could not be understood.".into())
}

/// Fetches a starter and creates `DESIGN.md` from it. Nothing is written unless the helper
/// succeeded, and an existing `DESIGN.md` is kept.
pub fn use_starter(
    path: &Path,
    id: &str,
    node_path: Option<&str>,
    scripts_dir: &Path,
) -> Result<(), String> {
    let node = node_for(node_path)?;
    use_starter_with(path, id, &node, &scripts_dir.join(HELPER))
}

fn use_starter_with(path: &Path, id: &str, node: &Path, script: &Path) -> Result<(), String> {
    let project = project_dir(path)?;
    if project.join(DESIGN_FILE).exists() {
        return Err("DESIGN.md already exists, so it was not changed.".into());
    }
    let bytes = run_helper(node, script, &["get", id], HELPER_TIMEOUT)?;
    create_design_md(&project, &bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn temp_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("ds-starters-{}-{label}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dunce::canonicalize(dir).unwrap()
    }

    fn real_node() -> PathBuf {
        PathBuf::from(
            node::detect(None)
                .expect("tests need Node 22.9 or later")
                .path,
        )
    }

    fn stub(dir: &Path, body: &str) -> PathBuf {
        let path = dir.join(HELPER);
        fs::write(&path, body).unwrap();
        path
    }

    const GOOD: &str = r#"
        const [command, id] = process.argv.slice(2);
        if (command === 'list') {
          process.stdout.write(JSON.stringify([{id:'google/a',name:'A',label:'A',source:'o/r',license:'MIT',sha:'abc'}]));
        } else {
          process.stdout.write(Buffer.from('---\nname: "Café"\n---\r\n' + id));
        }"#;

    #[test]
    fn list_parses_the_catalog() {
        let dir = temp_dir("list");
        let script = stub(&dir, GOOD);
        let list = list_with(&real_node(), &script).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].id, "google/a");
        assert_eq!(list[0].license, "MIT");
    }

    #[test]
    fn a_starter_is_written_byte_for_byte() {
        let dir = temp_dir("write");
        let script = stub(&dir, GOOD);
        use_starter_with(&dir, "google/a", &real_node(), &script).unwrap();
        assert_eq!(
            fs::read(dir.join(DESIGN_FILE)).unwrap(),
            "---\nname: \"Café\"\n---\r\ngoogle/a".as_bytes()
        );
    }

    #[test]
    fn a_failing_helper_writes_nothing_and_reports_its_message() {
        let dir = temp_dir("fail");
        let script = stub(
            &dir,
            "process.stdout.write('partial'); process.stderr.write('GitHub answered 404 for this starter.\\n'); process.exit(1);",
        );
        let error = use_starter_with(&dir, "google/a", &real_node(), &script).unwrap_err();
        assert_eq!(error, "GitHub answered 404 for this starter.");
        assert!(!dir.join(DESIGN_FILE).exists());
    }

    #[test]
    fn a_failing_helper_without_a_message_still_reports_something() {
        let dir = temp_dir("silent");
        let script = stub(&dir, "process.exit(3)");
        let error = use_starter_with(&dir, "google/a", &real_node(), &script).unwrap_err();
        assert!(error.contains("stopped with an error"));
        assert!(!dir.join(DESIGN_FILE).exists());
    }

    #[test]
    fn an_existing_design_md_is_kept_and_the_helper_is_not_run() {
        let dir = temp_dir("exists");
        fs::write(dir.join(DESIGN_FILE), "mine").unwrap();
        let marker = dir.join("ran");
        let script = stub(
            &dir,
            &format!(
                "require('node:fs').writeFileSync({:?}, '1'); process.stdout.write('theirs');",
                marker.to_string_lossy()
            ),
        );
        let error = use_starter_with(&dir, "google/a", &real_node(), &script).unwrap_err();
        assert!(error.contains("already exists"));
        assert_eq!(fs::read_to_string(dir.join(DESIGN_FILE)).unwrap(), "mine");
        assert!(!marker.exists());
    }

    #[test]
    fn a_missing_helper_is_reported() {
        let dir = temp_dir("missing");
        let error = list_with(&real_node(), &dir.join(HELPER)).unwrap_err();
        assert!(error.contains("not found"));
    }

    #[test]
    fn a_hung_helper_is_stopped() {
        let dir = temp_dir("hung");
        let script = stub(&dir, "setInterval(() => {}, 1000)");
        let error = run_helper(
            &real_node(),
            &script,
            &["get", "x"],
            Duration::from_millis(300),
        )
        .unwrap_err();
        assert!(error.contains("too long"));
    }

    #[test]
    fn unreadable_list_output_is_reported() {
        let dir = temp_dir("junk");
        let script = stub(&dir, "process.stdout.write('not json')");
        assert!(list_with(&real_node(), &script)
            .unwrap_err()
            .contains("could not be understood"));
    }
}
