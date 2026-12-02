//! Checks a project's `DESIGN.md` with the bundled `@google/design.md` linter under Node.
//! Never takes the run lock: it only reads the project folder.
use crate::node::{self, hide_window};
use crate::projects::{project_dir, DESIGN_FILE};
use serde::{Deserialize, Serialize};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

const LINT_TIMEOUT: Duration = Duration::from_secs(30);
const MAX_STDOUT: usize = 2 * 1024 * 1024;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Finding {
    pub severity: String,
    #[serde(default)]
    pub path: Option<String>,
    pub message: String,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, Default, PartialEq)]
pub struct Summary {
    #[serde(default)]
    pub errors: u32,
    #[serde(default)]
    pub warnings: u32,
    #[serde(default)]
    pub infos: u32,
}

#[derive(Deserialize)]
struct LintOutput {
    findings: Vec<Finding>,
    #[serde(default)]
    summary: Summary,
}

/// The three ways a check can end without findings are kept apart so the UI can say which.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum LintResult {
    Findings {
        findings: Vec<Finding>,
        summary: Summary,
    },
    /// `DESIGN.md` is not in the project folder.
    Missing,
    /// No suitable Node; the message is the same one runs show.
    NodeRequired {
        message: String,
    },
    CouldNotCheck {
        message: String,
    },
}

fn could_not_check(message: impl Into<String>) -> LintResult {
    LintResult::CouldNotCheck {
        message: message.into(),
    }
}

pub fn linter_cli(scripts_dir: &Path) -> PathBuf {
    scripts_dir
        .join("node_modules")
        .join("@google")
        .join("design.md")
        .join("dist")
        .join("index.js")
}

pub fn lint_design(project: &Path, node_path: Option<&str>, scripts_dir: &Path) -> LintResult {
    let Ok(project) = project_dir(project) else {
        return could_not_check("The project folder was not found.");
    };
    if !project.join(DESIGN_FILE).is_file() {
        return LintResult::Missing;
    }
    let node = match node::detect(node_path) {
        Ok(info) => PathBuf::from(info.path),
        Err(message) => return LintResult::NodeRequired { message },
    };
    run_lint(
        &node,
        &linter_cli(scripts_dir),
        &project,
        LINT_TIMEOUT,
        MAX_STDOUT,
    )
}

/// Runs `node <cli> lint DESIGN.md` in the project folder. Exit 0 and 1 both carry JSON.
fn run_lint(
    node: &Path,
    cli: &Path,
    project: &Path,
    timeout: Duration,
    max_stdout: usize,
) -> LintResult {
    if !cli.is_file() {
        return could_not_check(
            "The bundled DESIGN.md checker was not found. Reinstall Design Steering.",
        );
    }
    let mut command = Command::new(node);
    command
        .arg(cli)
        .arg("lint")
        .arg(DESIGN_FILE)
        .current_dir(project)
        .env_remove("FIGMA_TOKEN")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    hide_window(&mut command);
    let mut child = match command.spawn() {
        Ok(child) => child,
        Err(error) => return could_not_check(format!("Could not start Node: {error}")),
    };
    let mut stdout = child.stdout.take().expect("stdout is piped");
    // Reading continues past the cap so the child never blocks on a full pipe.
    let reader = std::thread::spawn(move || {
        let mut kept = Vec::new();
        let mut overflow = false;
        let mut chunk = [0u8; 16 * 1024];
        loop {
            match stdout.read(&mut chunk) {
                Ok(0) | Err(_) => break,
                Ok(count) => {
                    if kept.len() + count > max_stdout {
                        overflow = true;
                    } else {
                        kept.extend_from_slice(&chunk[..count]);
                    }
                }
            }
        }
        (kept, overflow)
    });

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
                let _ = reader.join();
                return could_not_check(format!("The check failed: {error}"));
            }
        }
    };
    let (bytes, overflow) = reader.join().unwrap_or_default();
    let Some(status) = status else {
        return could_not_check("The check took too long and was stopped.");
    };
    if overflow {
        return could_not_check("The check produced more output than the app accepts.");
    }
    if !matches!(status.code(), Some(0 | 1)) {
        return could_not_check("The checker stopped with an error.");
    }
    match serde_json::from_slice::<LintOutput>(&bytes) {
        Ok(output) => LintResult::Findings {
            findings: output.findings,
            summary: output.summary,
        },
        Err(_) => could_not_check("The checker's output could not be understood."),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn temp_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("ds-lint-{}-{label}", std::process::id()));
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

    /// A stand-in for the linter CLI: a script Node runs in place of `index.js`.
    fn stub_cli(dir: &Path, body: &str) -> PathBuf {
        let path = dir.join("stub-cli.js");
        fs::write(&path, body).unwrap();
        path
    }

    fn project_with_design(label: &str) -> PathBuf {
        let project = temp_dir(label);
        fs::write(project.join(DESIGN_FILE), "x").unwrap();
        project
    }

    fn run(cli_body: &str, label: &str, timeout: Duration, max: usize) -> LintResult {
        let project = project_with_design(label);
        let cli = stub_cli(&project, cli_body);
        run_lint(&real_node(), &cli, &project, timeout, max)
    }

    #[test]
    fn findings_and_summary_are_parsed() {
        let result = run(
            r#"console.log(JSON.stringify({findings:[
                {severity:"warning",path:"components.button",message:"contrast 3.52:1",rule:"x"},
                {severity:"info",message:"no path"}],
              summary:{errors:0,warnings:1,infos:1}}))"#,
            "findings",
            Duration::from_secs(10),
            MAX_STDOUT,
        );
        let LintResult::Findings { findings, summary } = result else {
            panic!("expected findings, got {result:?}");
        };
        assert_eq!(findings.len(), 2);
        assert_eq!(findings[0].path.as_deref(), Some("components.button"));
        assert_eq!(findings[1].path, None);
        assert_eq!((summary.errors, summary.warnings, summary.infos), (0, 1, 1));
    }

    #[test]
    fn exit_one_with_errors_still_reports_the_findings() {
        let result = run(
            r#"console.log(JSON.stringify({findings:[{severity:"error",message:"bad"}],
               summary:{errors:1,warnings:0,infos:0}})); process.exit(1)"#,
            "exit-one",
            Duration::from_secs(10),
            MAX_STDOUT,
        );
        assert!(matches!(result, LintResult::Findings { summary, .. } if summary.errors == 1));
    }

    #[test]
    fn other_exit_codes_invalid_json_and_big_output_could_not_be_checked() {
        for (label, body) in [
            ("exit-two", r#"console.log("{}"); process.exit(2)"#),
            ("not-json", r#"console.log("not json")"#),
            ("no-findings-key", r#"console.log("{}")"#),
            ("big", r#"console.log("x".repeat(5000))"#),
        ] {
            let result = run(body, label, Duration::from_secs(10), 1000);
            assert!(
                matches!(result, LintResult::CouldNotCheck { .. }),
                "{label}: {result:?}"
            );
        }
    }

    #[test]
    fn a_slow_checker_is_stopped_after_the_timeout() {
        let started = Instant::now();
        let result = run(
            "setTimeout(() => {}, 60000)",
            "timeout",
            Duration::from_millis(300),
            MAX_STDOUT,
        );
        assert!(
            matches!(&result, LintResult::CouldNotCheck { message } if message.contains("too long"))
        );
        assert!(started.elapsed() < Duration::from_secs(10));
    }

    #[test]
    fn a_missing_design_md_is_its_own_result() {
        let project = temp_dir("missing-design");
        let result = lint_design(&project, None, &project);
        assert_eq!(result, LintResult::Missing);
    }

    #[test]
    fn a_missing_checker_is_reported_not_run() {
        let project = project_with_design("missing-cli");
        let result = run_lint(
            &real_node(),
            &project.join("nope.js"),
            &project,
            Duration::from_secs(5),
            MAX_STDOUT,
        );
        assert!(matches!(result, LintResult::CouldNotCheck { .. }));
    }

    #[test]
    fn an_unusable_node_gives_the_nodes_own_message() {
        let project = project_with_design("bad-node");
        let result = lint_design(
            &project,
            Some(project.join("not-node").to_str().unwrap()),
            &project,
        );
        assert!(
            matches!(&result, LintResult::NodeRequired { message } if message.contains("could not be run"))
        );
    }

    #[test]
    fn checking_does_not_depend_on_the_run_lock() {
        let _held = crate::runner::RunGuard::acquire(&crate::RUNNING);
        let result = run(
            r#"console.log(JSON.stringify({findings:[],summary:{errors:0,warnings:0,infos:0}}))"#,
            "lock",
            Duration::from_secs(10),
            MAX_STDOUT,
        );
        assert!(matches!(result, LintResult::Findings { .. }));
    }
}
