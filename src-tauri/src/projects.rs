//! Project folders: the only code that reads or writes a user's project folder.
//!
//! In a project folder this module may create `DESIGN.md`, write `design-steering.json`, and
//! create or replace the critique copies under `critiques/` that the app wrote (or that the user
//! chose to replace). Save As may also copy `DESIGN.md` and `*-STEERING.md` into the new folder.
use crate::runs::{self, RunSource};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

pub const MANIFEST_FILE: &str = "design-steering.json";
pub const DESIGN_FILE: &str = "DESIGN.md";
const CRITIQUES_DIR: &str = "critiques";
const MANIFEST_VERSION: u32 = 1;
pub const MAX_DESIGN_BYTES: usize = 512 * 1024;

fn random_suffix() -> String {
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.subsec_nanos())
        .unwrap_or(0);
    format!(
        "{:x}{nanos:x}{:x}",
        std::process::id(),
        COUNTER.fetch_add(1, Ordering::Relaxed)
    )
}

// ---------------------------------------------------------------------------------------------
// Digest of a critique copy
// ---------------------------------------------------------------------------------------------

fn slash_path(path: &Path) -> String {
    path.components()
        .map(|part| part.as_os_str().to_string_lossy())
        .collect::<Vec<_>>()
        .join("/")
}

fn is_text_file(path: &Path) -> bool {
    path.extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("md") || ext.eq_ignore_ascii_case("json"))
}

fn normalize_newlines(bytes: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'\r' && bytes.get(index + 1) == Some(&b'\n') {
            index += 1;
        }
        out.push(bytes[index]);
        index += 1;
    }
    out
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// SHA-256 over sorted relative paths, path lengths and bytes. `.md` and `.json` files are hashed
/// with CRLF converted to LF so Git's line-ending conversion does not make a copy look edited.
fn digest_files(base: &Path, files: &[PathBuf]) -> io::Result<String> {
    let mut named: Vec<(String, &PathBuf)> =
        files.iter().map(|file| (slash_path(file), file)).collect();
    named.sort();
    let mut hasher = Sha256::new();
    for (name, file) in named {
        let mut bytes = fs::read(base.join(file))?;
        if is_text_file(file) {
            bytes = normalize_newlines(&bytes);
        }
        hasher.update((name.len() as u64).to_le_bytes());
        hasher.update(name.as_bytes());
        hasher.update((bytes.len() as u64).to_le_bytes());
        hasher.update(&bytes);
    }
    Ok(format!("sha256:{}", hex(&hasher.finalize())))
}

/// The digest of the files a run would export.
pub fn digest_run(run_dir: &Path, id: &str) -> io::Result<String> {
    digest_files(run_dir, &runs::snapshot_files(run_dir, id)?.files)
}

fn list_tree(dir: &Path, prefix: &Path, files: &mut Vec<PathBuf>) -> io::Result<()> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let relative = prefix.join(entry.file_name());
        let kind = entry.file_type()?;
        if kind.is_dir() {
            list_tree(&entry.path(), &relative, files)?;
        } else if kind.is_file() {
            files.push(relative);
        } else {
            return Err(io::Error::other("a link inside a critique copy"));
        }
    }
    Ok(())
}

/// The digest of every file in a copy folder. A link inside the folder makes it unreadable.
pub fn digest_dir(dir: &Path) -> io::Result<String> {
    let mut files = Vec::new();
    list_tree(dir, Path::new(""), &mut files)?;
    digest_files(dir, &files)
}

fn copy_tree(from: &Path, to: &Path) -> io::Result<()> {
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        let kind = entry.file_type()?;
        if kind.is_dir() {
            fs::create_dir(&target)?;
            copy_tree(&entry.path(), &target)?;
        } else if kind.is_file() {
            fs::copy(entry.path(), target)?;
        } else {
            return Err(io::Error::other("a link inside a critique copy"));
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------------------------
// Pages (runs grouped by the Figma page they came from)
// ---------------------------------------------------------------------------------------------

/// A page the user can link: all completed runs with the same page URL and run name.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PageSummary {
    pub page_url: String,
    pub run_name: String,
    pub title: String,
    pub newest_run_id: String,
    pub modified_ms: u64,
    pub partial: bool,
}

/// Runs without a readable `source.json` are skipped. Newest page first.
pub fn list_pages(runs_dir: &Path) -> Vec<PageSummary> {
    let mut pages: Vec<PageSummary> = Vec::new();
    for run in runs::list_runs_in(runs_dir) {
        let Some(RunSource {
            page_url,
            run_name,
            title,
        }) = runs::read_source(&runs_dir.join(&run.id))
        else {
            continue;
        };
        if pages
            .iter()
            .any(|page| page.page_url == page_url && page.run_name == run_name)
        {
            continue;
        }
        pages.push(PageSummary {
            title: title
                .filter(|text| !text.is_empty())
                .unwrap_or_else(|| run_name.clone()),
            page_url,
            run_name,
            newest_run_id: run.id,
            modified_ms: run.modified_ms,
            partial: run.partial,
        });
    }
    pages
}

fn find_page<'a>(pages: &'a [PageSummary], url: &str, name: &str) -> Option<&'a PageSummary> {
    pages
        .iter()
        .find(|page| page.page_url == url && page.run_name == name)
}

// ---------------------------------------------------------------------------------------------
// Manifest
// ---------------------------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Link {
    pub page_url: String,
    pub run_name: String,
    #[serde(default)]
    pub title: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ManifestEntry {
    pub page_url: String,
    pub run_name: String,
    #[serde(default)]
    pub title: String,
    pub folder: String,
    /// What the app last wrote into the copy folder; empty when nothing was written yet.
    #[serde(default)]
    pub digest: String,
}

impl ManifestEntry {
    fn matches(&self, link: &Link) -> bool {
        self.page_url == link.page_url && self.run_name == link.run_name
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Manifest {
    pub version: u32,
    pub critiques: Vec<ManifestEntry>,
}

#[derive(Debug)]
pub struct ManifestFile {
    pub manifest: Manifest,
    pub digest: String,
}

fn bytes_digest(bytes: &[u8]) -> String {
    format!("sha256:{}", hex(&Sha256::digest(normalize_newlines(bytes))))
}

/// `Ok(None)` when the project has no manifest yet.
pub fn read_manifest(project: &Path) -> Result<Option<ManifestFile>, String> {
    let bytes = match fs::read(project.join(MANIFEST_FILE)) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(format!("{MANIFEST_FILE} cannot be read: {error}")),
    };
    let value: serde_json::Value = serde_json::from_slice(&bytes)
        .map_err(|error| format!("{MANIFEST_FILE} cannot be read: {error}"))?;
    let version = value.get("version").and_then(serde_json::Value::as_u64);
    if version != Some(u64::from(MANIFEST_VERSION)) {
        return Err(format!(
            "{MANIFEST_FILE} has a version this app does not understand."
        ));
    }
    let manifest: Manifest = serde_json::from_value(value)
        .map_err(|error| format!("{MANIFEST_FILE} cannot be read: {error}"))?;
    Ok(Some(ManifestFile {
        manifest,
        digest: bytes_digest(&bytes),
    }))
}

/// Writes through a temporary file and a rename, and leaves the file alone when nothing changed.
/// Returns the digest of what is now in the folder.
pub fn write_manifest(project: &Path, manifest: &Manifest) -> Result<String, String> {
    let mut text = serde_json::to_string_pretty(manifest).map_err(|error| error.to_string())?;
    text.push('\n');
    let path = project.join(MANIFEST_FILE);
    if fs::read(&path).is_ok_and(|existing| existing == text.as_bytes()) {
        return Ok(bytes_digest(text.as_bytes()));
    }
    let temp = project.join(format!(".{MANIFEST_FILE}.tmp-{}", random_suffix()));
    let result = fs::write(&temp, &text).and_then(|()| fs::rename(&temp, &path));
    if let Err(error) = result {
        let _ = fs::remove_file(&temp);
        return Err(format!("Could not write {MANIFEST_FILE}: {error}"));
    }
    Ok(bytes_digest(text.as_bytes()))
}

// ---------------------------------------------------------------------------------------------
// Folders: validation and naming
// ---------------------------------------------------------------------------------------------

/// Resolves a project folder to a real directory.
pub fn project_dir(path: &Path) -> Result<PathBuf, String> {
    let dir =
        dunce::canonicalize(path).map_err(|_| "The project folder was not found.".to_string())?;
    if dir.is_dir() {
        Ok(dir)
    } else {
        Err("The project folder was not found.".into())
    }
}

/// `^[a-z0-9][a-z0-9-]{0,63}$`
pub fn is_valid_folder_name(name: &str) -> bool {
    let mut chars = name.chars();
    name.len() <= 64
        && chars
            .next()
            .is_some_and(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
        && chars.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

pub fn slugify(text: &str) -> String {
    let mut slug = String::new();
    for c in text.chars() {
        if c.is_ascii_alphanumeric() {
            slug.push(c.to_ascii_lowercase());
        } else if !slug.ends_with('-') && !slug.is_empty() {
            slug.push('-');
        }
    }
    slug.truncate(60);
    slug.trim_end_matches('-').to_string()
}

fn exists(path: &Path) -> bool {
    fs::symlink_metadata(path).is_ok()
}

/// A folder name for a link's first save: the title, else the run name, else `critique`, with
/// `-2`, `-3` added while another link or an existing entry in `critiques/` uses the name.
fn allocate_folder(project: &Path, taken: &HashSet<String>, link: &Link) -> String {
    let mut base = slugify(&link.title);
    if base.is_empty() {
        base = slugify(&link.run_name);
    }
    if base.is_empty() {
        base = "critique".into();
    }
    let critiques = project.join(CRITIQUES_DIR);
    let mut number = 1u32;
    loop {
        let name = if number == 1 {
            base.clone()
        } else {
            format!("{base}-{number}")
        };
        if !taken.contains(&name) && !exists(&critiques.join(&name)) {
            return name;
        }
        number += 1;
    }
}

/// The path of a link's copy folder, refusing names a manifest must not hold and links to
/// other places.
fn resolve_copy_dir(project: &Path, folder: &str) -> Result<PathBuf, String> {
    if !is_valid_folder_name(folder) {
        return Err(format!("The folder name \"{folder}\" is not allowed."));
    }
    let critiques = project.join(CRITIQUES_DIR);
    match fs::symlink_metadata(&critiques) {
        Ok(meta) if meta.file_type().is_symlink() => {
            return Err("critiques is a link to another place, so nothing is written.".into())
        }
        Ok(meta) if !meta.is_dir() => return Err("critiques is not a folder.".into()),
        Ok(_) => {}
        Err(error) if error.kind() == io::ErrorKind::NotFound => {}
        Err(error) => return Err(format!("Could not read critiques: {error}")),
    }
    let target = critiques.join(folder);
    if fs::symlink_metadata(&target).is_ok_and(|meta| meta.file_type().is_symlink()) {
        return Err(format!(
            "critiques/{folder} is a link to another place, so nothing is written."
        ));
    }
    Ok(target)
}

// ---------------------------------------------------------------------------------------------
// Writing a copy
// ---------------------------------------------------------------------------------------------

/// What may already be at the copy's folder.
pub enum Existing {
    Nothing,
    /// Only replace a folder whose digest is this (the app's own, unchanged copy).
    Unchanged(String),
    /// The user chose to replace it.
    Anything,
}

#[derive(Debug, PartialEq)]
pub enum CopyError {
    Changed,
    Failed(String),
}

impl From<io::Error> for CopyError {
    fn from(error: io::Error) -> Self {
        CopyError::Failed(error.to_string())
    }
}

fn install_copy(
    critiques: &Path,
    folder: &str,
    temp: &Path,
    existing: &Existing,
    rename: &dyn Fn(&Path, &Path) -> io::Result<()>,
) -> Result<(), CopyError> {
    let target = critiques.join(folder);
    let present = exists(&target);
    match (existing, present) {
        (Existing::Nothing, true) => {
            return Err(CopyError::Failed(format!(
                "critiques/{folder} already exists."
            )))
        }
        (Existing::Unchanged(digest), true)
            if digest_dir(&target).ok().as_deref() != Some(digest.as_str()) =>
        {
            return Err(CopyError::Changed)
        }
        _ => {}
    }
    if !present {
        return Ok(rename(temp, &target)?);
    }
    let old = critiques.join(format!(".{folder}.old-{}", random_suffix()));
    rename(&target, &old)?;
    if let Err(error) = rename(temp, &target) {
        let _ = fs::rename(&old, &target);
        return Err(error.into());
    }
    let _ = fs::remove_dir_all(&old);
    Ok(())
}

/// Builds the copy beside its final place, then swaps it in. Returns the digest of the new copy.
pub fn write_copy(
    project: &Path,
    folder: &str,
    existing: &Existing,
    fill: &dyn Fn(&Path) -> io::Result<()>,
) -> Result<String, CopyError> {
    write_copy_with(project, folder, existing, fill, &|from, to| {
        fs::rename(from, to)
    })
}

fn write_copy_with(
    project: &Path,
    folder: &str,
    existing: &Existing,
    fill: &dyn Fn(&Path) -> io::Result<()>,
    rename: &dyn Fn(&Path, &Path) -> io::Result<()>,
) -> Result<String, CopyError> {
    resolve_copy_dir(project, folder).map_err(CopyError::Failed)?;
    let critiques = project.join(CRITIQUES_DIR);
    fs::create_dir_all(&critiques)?;
    let temp = critiques.join(format!(".{folder}.tmp-{}", random_suffix()));
    fs::create_dir(&temp)?;
    let result = (|| {
        fill(&temp)?;
        let digest = digest_dir(&temp)?;
        install_copy(&critiques, folder, &temp, existing, rename)?;
        Ok(digest)
    })();
    if result.is_err() {
        let _ = fs::remove_dir_all(&temp);
    }
    result
}

// ---------------------------------------------------------------------------------------------
// Linking one page: shared by Save, Save As and updates after a run
// ---------------------------------------------------------------------------------------------

#[derive(Serialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "kebab-case")]
pub enum LinkStatus {
    Copied,
    Replaced,
    Current,
    Changed,
    NoRun,
    Error,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LinkOutcome {
    pub page_url: String,
    pub run_name: String,
    pub status: LinkStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub folder: Option<String>,
}

struct Synced {
    entry: Option<ManifestEntry>,
    outcome: LinkOutcome,
}

struct Source<'a> {
    /// The run to copy: its folder and id.
    run: Option<(&'a Path, &'a str)>,
    /// A copy folder and its digest to take when there is no run and no copy yet.
    fallback: Option<(PathBuf, String)>,
}

fn write_run_copy(
    project: &Path,
    folder: &str,
    existing: &Existing,
    run_dir: &Path,
    run_id: &str,
) -> Result<String, CopyError> {
    write_copy(project, folder, existing, &|to| {
        runs::copy_snapshot(run_dir, to, run_id)
    })
}

/// Brings one link's copy up to date by the digest rules, and returns its updated entry.
/// `force` replaces a changed copy. `entry` is `None` for a link that was never saved.
fn sync_link(
    project: &Path,
    link: &Link,
    entry: Option<&ManifestEntry>,
    source: &Source,
    taken: &mut HashSet<String>,
    force: bool,
) -> Synced {
    let is_new = entry.is_none();
    let mut current = match entry {
        Some(existing) => existing.clone(),
        None => {
            let folder = allocate_folder(project, taken, link);
            taken.insert(folder.clone());
            ManifestEntry {
                page_url: link.page_url.clone(),
                run_name: link.run_name.clone(),
                title: link.title.clone(),
                folder,
                digest: String::new(),
            }
        }
    };
    if !link.title.is_empty() {
        current.title = link.title.clone();
    }
    let finish = |entry: ManifestEntry, status, message: Option<String>| Synced {
        outcome: LinkOutcome {
            page_url: entry.page_url.clone(),
            run_name: entry.run_name.clone(),
            status,
            message,
            folder: Some(entry.folder.clone()),
        },
        entry: Some(entry),
    };
    let failed = |entry: ManifestEntry, message: String| {
        let mut synced = finish(entry.clone(), LinkStatus::Error, Some(message));
        if is_new {
            synced.entry = None;
        }
        synced
    };

    let target = match resolve_copy_dir(project, &current.folder) {
        Ok(target) => target,
        Err(message) => {
            // A tampered entry is kept exactly as it was found.
            let mut kept = entry.cloned().unwrap_or_else(|| current.clone());
            kept.title = current.title.clone();
            return failed(kept, message);
        }
    };
    let present = exists(&target);

    let Some((run_dir, run_id)) = source.run else {
        if !present {
            if let Some((from, digest)) = &source.fallback {
                let result = write_copy(project, &current.folder, &Existing::Nothing, &|to| {
                    copy_tree(from, to)
                });
                return match result {
                    Ok(_) => {
                        current.digest = digest.clone();
                        finish(current, LinkStatus::Copied, None)
                    }
                    Err(error) => failed(current, copy_error_message(&error)),
                };
            }
        }
        return finish(
            current,
            LinkStatus::NoRun,
            Some("No run of this page is in the app. Pull it from Figma.".into()),
        );
    };

    let run_digest = match digest_run(run_dir, run_id) {
        Ok(digest) => digest,
        Err(error) => return failed(current, format!("Could not read the run: {error}")),
    };
    let replace = |current: ManifestEntry, existing: Existing, status| match write_run_copy(
        project,
        &current.folder,
        &existing,
        run_dir,
        run_id,
    ) {
        Ok(digest) => {
            let mut entry = current;
            entry.digest = digest;
            finish(entry, status, None)
        }
        Err(CopyError::Changed) => finish(
            current,
            LinkStatus::Changed,
            Some("The copy was changed, so it was not updated.".into()),
        ),
        Err(error) => failed(current, copy_error_message(&error)),
    };

    if !present {
        return replace(current, Existing::Nothing, LinkStatus::Copied);
    }
    let folder_digest = digest_dir(&target).ok();
    if folder_digest.as_deref() == Some(run_digest.as_str()) {
        current.digest = run_digest;
        return finish(current, LinkStatus::Current, None);
    }
    if !current.digest.is_empty() && folder_digest.as_deref() == Some(current.digest.as_str()) {
        let existing = Existing::Unchanged(current.digest.clone());
        return replace(current, existing, LinkStatus::Replaced);
    }
    if force {
        return replace(current, Existing::Anything, LinkStatus::Replaced);
    }
    if current.digest.is_empty() {
        let message = format!(
            "critiques/{} already exists and was not written by Design Steering.",
            current.folder
        );
        return failed(current, message);
    }
    finish(
        current,
        LinkStatus::Changed,
        Some("The copy was changed, so it was not updated.".into()),
    )
}

fn copy_error_message(error: &CopyError) -> String {
    match error {
        CopyError::Changed => "The copy was changed, so it was not updated.".into(),
        CopyError::Failed(message) => format!("Could not write the copy: {message}"),
    }
}

fn newest_run<'a>(
    runs_dir: &Path,
    pages: &'a [PageSummary],
    link: &Link,
) -> Option<(PathBuf, &'a str)> {
    let page = find_page(pages, &link.page_url, &link.run_name)?;
    let dir = runs::resolve_run(runs_dir, &page.newest_run_id).ok()?;
    Some((dir, page.newest_run_id.as_str()))
}

fn dedupe(links: &[Link]) -> Vec<&Link> {
    let mut seen: Vec<&Link> = Vec::new();
    for link in links {
        if !seen
            .iter()
            .any(|other| other.page_url == link.page_url && other.run_name == link.run_name)
        {
            seen.push(link);
        }
    }
    seen
}

fn upsert(entries: &mut Vec<ManifestEntry>, entry: ManifestEntry) {
    match entries
        .iter_mut()
        .find(|existing| existing.page_url == entry.page_url && existing.run_name == entry.run_name)
    {
        Some(slot) => *slot = entry,
        None => entries.push(entry),
    }
}

// ---------------------------------------------------------------------------------------------
// Reading a project
// ---------------------------------------------------------------------------------------------

fn is_steering_name(name: &str) -> bool {
    name.to_ascii_lowercase().ends_with("-steering.md")
}

/// `DESIGN.md` first, then the top-level steering files in name order.
pub fn project_files(dir: &Path) -> Vec<String> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut files: Vec<String> = entries
        .filter_map(Result::ok)
        .filter_map(|entry| {
            let name = entry.file_name().into_string().ok()?;
            let is_file = fs::metadata(entry.path()).is_ok_and(|meta| meta.is_file());
            (is_file && (name == DESIGN_FILE || is_steering_name(&name))).then_some(name)
        })
        .collect();
    files.sort_by(|a, b| {
        (a != DESIGN_FILE)
            .cmp(&(b != DESIGN_FILE))
            .then_with(|| a.to_lowercase().cmp(&b.to_lowercase()))
    });
    files
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LinkState {
    pub page_url: String,
    pub run_name: String,
    pub title: String,
    pub folder: String,
    pub copy_exists: bool,
    /// The copy is what the app last wrote.
    pub unchanged: bool,
    /// A local run of the page differs from what the copy holds.
    pub newer_run: bool,
    pub has_run: bool,
    pub error: Option<String>,
}

#[derive(Serialize, Default, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectState {
    pub missing: bool,
    pub files: Vec<String>,
    pub has_design: bool,
    pub links: Vec<LinkState>,
    pub manifest_digest: Option<String>,
    pub manifest_error: Option<String>,
}

pub fn read_project(runs_dir: &Path, path: &Path) -> ProjectState {
    let Ok(project) = project_dir(path) else {
        return ProjectState {
            missing: true,
            ..ProjectState::default()
        };
    };
    let files = project_files(&project);
    let mut state = ProjectState {
        has_design: files.iter().any(|name| name == DESIGN_FILE),
        files,
        ..ProjectState::default()
    };
    let manifest = match read_manifest(&project) {
        Ok(manifest) => manifest,
        Err(message) => {
            state.manifest_error = Some(message);
            return state;
        }
    };
    let Some(ManifestFile { manifest, digest }) = manifest else {
        return state;
    };
    state.manifest_digest = Some(digest);
    let pages = list_pages(runs_dir);
    state.links = manifest
        .critiques
        .into_iter()
        .map(|entry| {
            let link = Link {
                page_url: entry.page_url.clone(),
                run_name: entry.run_name.clone(),
                title: entry.title.clone(),
            };
            let run = newest_run(runs_dir, &pages, &link);
            let mut link_state = LinkState {
                page_url: entry.page_url,
                run_name: entry.run_name,
                title: entry.title,
                folder: entry.folder.clone(),
                copy_exists: false,
                unchanged: false,
                newer_run: false,
                has_run: run.is_some(),
                error: None,
            };
            match resolve_copy_dir(&project, &entry.folder) {
                Err(message) => link_state.error = Some(message),
                Ok(target) => {
                    link_state.copy_exists = exists(&target);
                    let folder_digest = digest_dir(&target).ok();
                    link_state.unchanged = link_state.copy_exists
                        && !entry.digest.is_empty()
                        && folder_digest.as_deref() == Some(entry.digest.as_str());
                    link_state.newer_run = run.is_some_and(|(dir, id)| {
                        digest_run(&dir, id).ok().as_deref() != Some(entry.digest.as_str())
                    });
                }
            }
            link_state
        })
        .collect();
    state
}

// ---------------------------------------------------------------------------------------------
// Save
// ---------------------------------------------------------------------------------------------

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    pub outcomes: Vec<LinkOutcome>,
    pub links: Vec<ManifestEntry>,
    pub manifest_digest: String,
}

/// Writes the links and brings each copy up to date. Writes nothing when the manifest cannot be
/// read, and writes the manifest last. Copies of unlinked pages are left in place.
pub fn save_project(runs_dir: &Path, path: &Path, links: &[Link]) -> Result<SaveResult, String> {
    let project = project_dir(path)?;
    let existing = read_manifest(&project)?.map(|file| file.manifest.critiques);
    let existing = existing.unwrap_or_default();
    let pages = list_pages(runs_dir);
    let mut taken: HashSet<String> = existing.iter().map(|entry| entry.folder.clone()).collect();
    let mut entries = Vec::new();
    let mut outcomes = Vec::new();
    for link in dedupe(links) {
        let entry = existing.iter().find(|entry| entry.matches(link));
        let run = newest_run(runs_dir, &pages, link);
        let source = Source {
            run: run.as_ref().map(|(dir, id)| (dir.as_path(), *id)),
            fallback: None,
        };
        let synced = sync_link(&project, link, entry, &source, &mut taken, false);
        entries.extend(synced.entry);
        outcomes.push(synced.outcome);
    }
    let manifest_digest = write_manifest(
        &project,
        &Manifest {
            version: MANIFEST_VERSION,
            critiques: entries.clone(),
        },
    )?;
    Ok(SaveResult {
        outcomes,
        links: entries,
        manifest_digest,
    })
}

/// Replaces a changed copy with the newest run of its page, after the user confirmed.
pub fn replace_copy(runs_dir: &Path, path: &Path, link: &Link) -> Result<LinkOutcome, String> {
    let project = project_dir(path)?;
    let mut manifest = read_manifest(&project)?
        .ok_or_else(|| format!("{MANIFEST_FILE} does not list this page."))?
        .manifest;
    let entry = manifest
        .critiques
        .iter()
        .find(|entry| entry.matches(link))
        .cloned()
        .ok_or_else(|| format!("{MANIFEST_FILE} does not list this page."))?;
    let pages = list_pages(runs_dir);
    let run = newest_run(runs_dir, &pages, link);
    let source = Source {
        run: run.as_ref().map(|(dir, id)| (dir.as_path(), *id)),
        fallback: None,
    };
    let own = Link {
        title: entry.title.clone(),
        ..link.clone()
    };
    let mut taken = HashSet::new();
    let synced = sync_link(&project, &own, Some(&entry), &source, &mut taken, true);
    if let Some(updated) = synced.entry {
        upsert(&mut manifest.critiques, updated);
        write_manifest(&project, &manifest)?;
    }
    Ok(synced.outcome)
}

// ---------------------------------------------------------------------------------------------
// Save As
// ---------------------------------------------------------------------------------------------

#[derive(Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum SaveAsMode {
    Check,
    Keep,
    Replace,
}

#[derive(Serialize, Default, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SaveAsResult {
    /// Files and copies already in the target that `replace` would overwrite.
    pub conflicts: Vec<String>,
    pub outcomes: Vec<LinkOutcome>,
    /// The project's links after merging with the target's own manifest.
    pub links: Vec<ManifestEntry>,
    pub manifest_digest: Option<String>,
}

fn copy_project_file(from: &Path, to: &Path, replace: bool) -> Result<(), String> {
    let name = from.file_name().unwrap_or_default().to_string_lossy();
    match fs::symlink_metadata(to) {
        Ok(_) if !replace => return Ok(()),
        Ok(meta) if meta.file_type().is_symlink() || meta.is_dir() => {
            return Err(format!("{name} in the chosen folder cannot be replaced."))
        }
        Ok(_) => {}
        Err(error) if error.kind() == io::ErrorKind::NotFound => {}
        Err(error) => return Err(format!("Could not read {name}: {error}")),
    }
    let temp = to.with_file_name(format!(".{name}.tmp-{}", random_suffix()));
    let result = fs::copy(from, &temp).and_then(|_| fs::rename(&temp, to));
    if let Err(error) = result {
        let _ = fs::remove_file(&temp);
        return Err(format!("Could not write {name}: {error}"));
    }
    Ok(())
}

/// Saves the project into another folder and never changes `from`. With `Check` it only lists
/// what already exists in `to`. Files already in `to` are kept under `Keep` and overwritten under
/// `Replace`; folders in `to` that no link claims are never touched.
pub fn save_project_as(
    runs_dir: &Path,
    from: &Path,
    to: &Path,
    links: &[Link],
    mode: SaveAsMode,
) -> Result<SaveAsResult, String> {
    let to = project_dir(to)?;
    let from = project_dir(from).ok();
    if from.as_deref() == Some(to.as_path()) {
        return Err("Choose a different folder.".into());
    }
    let to_entries = read_manifest(&to)?
        .map(|file| file.manifest.critiques)
        .unwrap_or_default();
    let from_entries = from
        .as_deref()
        .and_then(|dir| read_manifest(dir).ok().flatten())
        .map(|file| file.manifest.critiques)
        .unwrap_or_default();
    let carried = from.as_deref().map(project_files).unwrap_or_default();
    let links = dedupe(links);

    let mut conflicts: Vec<String> = carried
        .iter()
        .filter(|name| exists(&to.join(name)))
        .cloned()
        .collect();
    for link in &links {
        let Some(entry) = to_entries.iter().find(|entry| entry.matches(link)) else {
            continue;
        };
        let Ok(target) = resolve_copy_dir(&to, &entry.folder) else {
            continue;
        };
        if exists(&target) && digest_dir(&target).ok().as_deref() != Some(entry.digest.as_str()) {
            conflicts.push(format!("{CRITIQUES_DIR}/{}", entry.folder));
        }
    }
    if mode == SaveAsMode::Check {
        return Ok(SaveAsResult {
            conflicts,
            ..SaveAsResult::default()
        });
    }

    let replace = mode == SaveAsMode::Replace;
    if let Some(from) = &from {
        for name in &carried {
            copy_project_file(&from.join(name), &to.join(name), replace)?;
        }
    }

    let pages = list_pages(runs_dir);
    let mut merged = to_entries;
    let mut taken: HashSet<String> = merged.iter().map(|entry| entry.folder.clone()).collect();
    let mut outcomes = Vec::new();
    for link in links {
        let entry = merged.iter().find(|entry| entry.matches(link)).cloned();
        let run = newest_run(runs_dir, &pages, link);
        let fallback = from_entries
            .iter()
            .find(|entry| entry.matches(link))
            .and_then(|entry| {
                let dir = resolve_copy_dir(from.as_deref()?, &entry.folder).ok()?;
                (dir.is_dir() && !entry.digest.is_empty()).then(|| (dir, entry.digest.clone()))
            });
        let source = Source {
            run: run.as_ref().map(|(dir, id)| (dir.as_path(), *id)),
            fallback,
        };
        let synced = sync_link(&to, link, entry.as_ref(), &source, &mut taken, replace);
        if let Some(updated) = synced.entry {
            upsert(&mut merged, updated);
        }
        outcomes.push(synced.outcome);
    }
    let manifest_digest = write_manifest(
        &to,
        &Manifest {
            version: MANIFEST_VERSION,
            critiques: merged.clone(),
        },
    )?;
    Ok(SaveAsResult {
        conflicts,
        outcomes,
        links: merged,
        manifest_digest: Some(manifest_digest),
    })
}

// ---------------------------------------------------------------------------------------------
// Update after a run
// ---------------------------------------------------------------------------------------------

#[derive(Serialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "kebab-case")]
pub enum UpdateStatus {
    Updated,
    Changed,
    MissingFolder,
    UnreadableManifest,
    Error,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectUpdate {
    pub path: String,
    pub status: UpdateStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
}

/// Applies the Save rules to the matching link in each saved manifest, rewriting only that
/// entry's digest. A project without a matching link is left out of the result. Nothing outside
/// the project folders is changed: no run, no outbox.
pub fn update_linked_projects(
    runs_dir: &Path,
    run_id: &str,
    paths: &[String],
) -> Result<Vec<ProjectUpdate>, String> {
    let run_dir = runs::resolve_run(runs_dir, run_id)?;
    let Some(source) = runs::read_source(&run_dir) else {
        return Ok(Vec::new());
    };
    let link = Link {
        page_url: source.page_url,
        run_name: source.run_name,
        title: String::new(),
    };
    let mut updates = Vec::new();
    for path in paths {
        let update = |status, message: Option<String>| ProjectUpdate {
            path: path.clone(),
            status,
            message,
        };
        let Ok(project) = project_dir(Path::new(path)) else {
            updates.push(update(
                UpdateStatus::MissingFolder,
                Some("The folder was not found.".into()),
            ));
            continue;
        };
        let mut manifest = match read_manifest(&project) {
            Ok(Some(file)) => file.manifest,
            Ok(None) => continue,
            Err(message) => {
                updates.push(update(UpdateStatus::UnreadableManifest, Some(message)));
                continue;
            }
        };
        let Some(entry) = manifest.critiques.iter().find(|entry| entry.matches(&link)) else {
            continue;
        };
        let entry = entry.clone();
        let own = Link {
            title: entry.title.clone(),
            ..link.clone()
        };
        let source = Source {
            run: Some((run_dir.as_path(), run_id)),
            fallback: None,
        };
        let mut taken = HashSet::new();
        let synced = sync_link(&project, &own, Some(&entry), &source, &mut taken, false);
        if let Some(updated) = synced.entry {
            upsert(&mut manifest.critiques, updated);
            if let Err(message) = write_manifest(&project, &manifest) {
                updates.push(update(UpdateStatus::Error, Some(message)));
                continue;
            }
        }
        updates.push(match synced.outcome.status {
            LinkStatus::Copied | LinkStatus::Replaced | LinkStatus::Current => {
                update(UpdateStatus::Updated, None)
            }
            LinkStatus::Changed => update(UpdateStatus::Changed, synced.outcome.message),
            LinkStatus::NoRun | LinkStatus::Error => {
                update(UpdateStatus::Error, synced.outcome.message)
            }
        });
    }
    Ok(updates)
}

// ---------------------------------------------------------------------------------------------
// DESIGN.md and opening items
// ---------------------------------------------------------------------------------------------

/// Creates `DESIGN.md` only when there is none, and never overwrites.
pub fn create_design_md(path: &Path, content: &[u8]) -> Result<(), String> {
    use std::io::Write;
    let project = project_dir(path)?;
    if content.len() > MAX_DESIGN_BYTES {
        return Err("DESIGN.md is too large.".into());
    }
    let target = project.join(DESIGN_FILE);
    let mut file = match fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&target)
    {
        Ok(file) => file,
        Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {
            return Err("DESIGN.md already exists, so it was not changed.".into())
        }
        Err(error) => return Err(format!("Could not create DESIGN.md: {error}")),
    };
    if let Err(error) = file.write_all(content) {
        drop(file);
        let _ = fs::remove_file(&target);
        return Err(format!("Could not write DESIGN.md: {error}"));
    }
    Ok(())
}

/// The path of an item the app may open: `""` for the project folder, `DESIGN.md`, a top-level
/// steering file, or `critiques/<folder>` for a linked copy.
pub fn resolve_project_item(path: &Path, name: &str) -> Result<PathBuf, String> {
    let project = project_dir(path)?;
    if name.is_empty() {
        return Ok(project);
    }
    if project_files(&project).iter().any(|file| file == name) {
        return Ok(project.join(name));
    }
    if let Some(folder) = name.strip_prefix("critiques/") {
        let linked = read_manifest(&project)?
            .is_some_and(|file| file.manifest.critiques.iter().any(|e| e.folder == folder));
        if linked {
            let target = resolve_copy_dir(&project, folder)?;
            if target.is_dir() {
                return Ok(target);
            }
        }
    }
    Err(format!("\"{name}\" cannot be opened from a project."))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    fn temp_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "ds-projects-{}-{}-{label}",
            std::process::id(),
            random_suffix()
        ));
        fs::create_dir_all(&dir).unwrap();
        dunce::canonicalize(dir).unwrap()
    }

    fn make_run(runs: &Path, id: &str, url: &str, name: &str, title: &str, age: u64, md: &str) {
        let dir = runs.join(id);
        fs::create_dir_all(dir.join("screens")).unwrap();
        fs::write(dir.join("screens/1-a.png"), b"png").unwrap();
        fs::write(dir.join("x-figma-comments.json"), b"[]").unwrap();
        fs::write(dir.join("screens/pins.json"), b"{}").unwrap();
        fs::write(dir.join("outbox.json"), b"secret").unwrap();
        runs::write_source(
            &dir,
            &RunSource {
                page_url: url.into(),
                run_name: name.into(),
                title: Some(title.into()),
            },
        )
        .unwrap();
        let path = dir.join(format!("{id}.md"));
        fs::write(&path, md).unwrap();
        fs::OpenOptions::new()
            .write(true)
            .open(&path)
            .unwrap()
            .set_modified(SystemTime::now() - Duration::from_secs(age))
            .unwrap();
    }

    fn link(url: &str, name: &str, title: &str) -> Link {
        Link {
            page_url: url.into(),
            run_name: name.into(),
            title: title.into(),
        }
    }

    fn manifest_of(project: &Path) -> Manifest {
        read_manifest(project).unwrap().unwrap().manifest
    }

    fn statuses(result: &SaveResult) -> Vec<LinkStatus> {
        result
            .outcomes
            .iter()
            .map(|outcome| outcome.status)
            .collect()
    }

    // 2.1 / 2.2 ------------------------------------------------------------------------------

    #[test]
    fn digest_depends_on_content_but_not_line_endings() {
        let a = temp_dir("digest-a");
        let b = temp_dir("digest-b");
        let c = temp_dir("digest-c");
        fs::write(a.join("x.md"), "- [ ] one\n- [ ] two\n").unwrap();
        fs::write(b.join("x.md"), "- [ ] one\r\n- [ ] two\r\n").unwrap();
        fs::write(c.join("x.md"), "- [x] one\n- [ ] two\n").unwrap();
        for dir in [&a, &b, &c] {
            fs::create_dir_all(dir.join("screens")).unwrap();
            fs::write(dir.join("screens/1.png"), b"\r\n").unwrap();
        }
        assert_eq!(digest_dir(&a).unwrap(), digest_dir(&b).unwrap());
        assert_ne!(digest_dir(&a).unwrap(), digest_dir(&c).unwrap());
        assert!(digest_dir(&a).unwrap().starts_with("sha256:"));
        // PNG bytes are not newline-converted.
        fs::write(b.join("screens/1.png"), b"\n").unwrap();
        assert_ne!(digest_dir(&a).unwrap(), digest_dir(&b).unwrap());
    }

    #[test]
    fn a_run_and_its_fresh_copy_have_the_same_digest() {
        let runs = temp_dir("digest-runs");
        let project = temp_dir("digest-project");
        make_run(
            &runs,
            "home-design-critique",
            "u",
            "home",
            "Home",
            5,
            "# Home\n",
        );
        let run = runs.join("home-design-critique");
        let digest = digest_run(&run, "home-design-critique").unwrap();
        let written = write_run_copy(
            &project,
            "home",
            &Existing::Nothing,
            &run,
            "home-design-critique",
        )
        .unwrap();
        assert_eq!(written, digest);
        assert_eq!(digest_dir(&project.join("critiques/home")).unwrap(), digest);
    }

    // 2.3 ------------------------------------------------------------------------------------

    #[test]
    fn pages_group_runs_and_skip_runs_without_a_record() {
        let runs = temp_dir("pages");
        make_run(
            &runs,
            "home-design-critique",
            "u1",
            "home",
            "Home",
            300,
            "old",
        );
        make_run(
            &runs,
            "home-design-critique-1",
            "u1",
            "home",
            "Home v2",
            10,
            "new",
        );
        make_run(
            &runs,
            "cart-design-critique",
            "u2",
            "cart",
            "Cart",
            100,
            "cart",
        );
        make_run(&runs, "old-design-critique", "u3", "old", "Old", 400, "x");
        fs::remove_file(runs.join("old-design-critique/source.json")).unwrap();
        fs::write(runs.join("cart-design-critique/partial-report.json"), b"{}").unwrap();

        let pages = list_pages(&runs);
        assert_eq!(pages.len(), 2);
        assert_eq!(pages[0].newest_run_id, "home-design-critique-1");
        assert_eq!(pages[0].title, "Home v2");
        assert!(!pages[0].partial);
        assert_eq!(pages[1].run_name, "cart");
        assert!(pages[1].partial);
    }

    #[test]
    fn a_partial_newest_run_marks_the_page_partial() {
        let runs = temp_dir("pages-partial");
        make_run(&runs, "a-design-critique", "u", "a", "A", 100, "x");
        make_run(&runs, "a-design-critique-1", "u", "a", "A", 1, "y");
        fs::write(runs.join("a-design-critique-1/partial-report.json"), b"{}").unwrap();
        let pages = list_pages(&runs);
        assert_eq!(pages.len(), 1);
        assert!(pages[0].partial);
    }

    // 2.4 ------------------------------------------------------------------------------------

    #[test]
    fn manifest_round_trips_with_two_space_json_and_a_trailing_newline() {
        let project = temp_dir("manifest");
        let manifest = Manifest {
            version: 1,
            critiques: vec![ManifestEntry {
                page_url: "https://figma.test/a".into(),
                run_name: "home".into(),
                title: "Home".into(),
                folder: "home".into(),
                digest: "sha256:abc".into(),
            }],
        };
        write_manifest(&project, &manifest).unwrap();
        let text = fs::read_to_string(project.join(MANIFEST_FILE)).unwrap();
        assert!(text.ends_with("}\n"));
        assert!(text.contains("\n  \"version\": 1"));
        assert_eq!(read_manifest(&project).unwrap().unwrap().manifest, manifest);
        let leftovers: Vec<_> = fs::read_dir(&project)
            .unwrap()
            .filter_map(Result::ok)
            .collect();
        assert_eq!(leftovers.len(), 1);
    }

    #[test]
    fn a_malformed_or_unknown_version_manifest_is_reported() {
        let project = temp_dir("manifest-bad");
        assert!(read_manifest(&project).unwrap().is_none());
        fs::write(project.join(MANIFEST_FILE), "{ nope").unwrap();
        assert!(read_manifest(&project)
            .unwrap_err()
            .contains("cannot be read"));
        fs::write(
            project.join(MANIFEST_FILE),
            r#"{"version":2,"critiques":[]}"#,
        )
        .unwrap();
        assert!(read_manifest(&project).unwrap_err().contains("version"));
    }

    #[test]
    fn the_manifest_holds_no_token_or_outbox_field() {
        let entry = serde_json::to_value(ManifestEntry {
            page_url: "u".into(),
            run_name: "n".into(),
            title: "t".into(),
            folder: "f".into(),
            digest: "d".into(),
        })
        .unwrap();
        let mut keys: Vec<_> = entry.as_object().unwrap().keys().cloned().collect();
        keys.sort();
        assert_eq!(keys, ["digest", "folder", "pageUrl", "runName", "title"]);
        let manifest = serde_json::to_value(Manifest {
            version: 1,
            critiques: vec![],
        })
        .unwrap();
        let mut keys: Vec<_> = manifest.as_object().unwrap().keys().cloned().collect();
        keys.sort();
        assert_eq!(keys, ["critiques", "version"]);
    }

    // 2.5 ------------------------------------------------------------------------------------

    #[test]
    fn folder_names_are_slugs_and_unique() {
        assert_eq!(slugify("Home Page!"), "home-page");
        assert_eq!(slugify("  --  "), "");
        assert_eq!(slugify(&"a".repeat(100)).len(), 60);

        let project = temp_dir("alloc");
        let mut taken = HashSet::new();
        let first = allocate_folder(&project, &taken, &link("u1", "home", "Home"));
        taken.insert(first.clone());
        let second = allocate_folder(&project, &taken, &link("u2", "home", "Home"));
        assert_eq!((first.as_str(), second.as_str()), ("home", "home-2"));
        assert_eq!(
            allocate_folder(&project, &taken, &link("u", "My Run", "")),
            "my-run"
        );
        assert_eq!(
            allocate_folder(&project, &taken, &link("u", "", "")),
            "critique"
        );
    }

    #[test]
    fn an_existing_user_folder_is_not_reused() {
        let project = temp_dir("alloc-existing");
        fs::create_dir_all(project.join("critiques/home")).unwrap();
        fs::write(project.join("critiques/home/mine.md"), "mine").unwrap();
        let name = allocate_folder(&project, &HashSet::new(), &link("u", "home", "Home"));
        assert_eq!(name, "home-2");
    }

    #[test]
    fn unsafe_folder_names_and_symlinked_critiques_are_refused() {
        let project = temp_dir("validate");
        for bad in [
            "../outside",
            "/abs",
            "a/b",
            "",
            ".hidden",
            "UP",
            &"a".repeat(65),
        ] {
            assert!(resolve_copy_dir(&project, bad).is_err(), "{bad}");
        }
        assert!(resolve_copy_dir(&project, "home").is_ok());
        assert!(is_valid_folder_name(&"a".repeat(64)));

        #[cfg(unix)]
        {
            let outside = temp_dir("validate-outside");
            std::os::unix::fs::symlink(&outside, project.join("critiques")).unwrap();
            assert!(resolve_copy_dir(&project, "home").is_err());
            fs::remove_file(project.join("critiques")).unwrap();
            fs::create_dir(project.join("critiques")).unwrap();
            std::os::unix::fs::symlink(&outside, project.join("critiques/home")).unwrap();
            assert!(resolve_copy_dir(&project, "home").is_err());
        }
    }

    // 2.6 ------------------------------------------------------------------------------------

    fn fill_with(text: &'static str) -> impl Fn(&Path) -> io::Result<()> {
        move |to| fs::write(to.join("a.md"), text)
    }

    fn only_entries(dir: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(dir)
            .unwrap()
            .filter_map(Result::ok)
            .map(|entry| entry.file_name().to_string_lossy().to_string())
            .collect();
        names.sort();
        names
    }

    #[test]
    fn replacing_a_copy_leaves_only_the_new_one() {
        let project = temp_dir("swap");
        let first = write_copy(&project, "home", &Existing::Nothing, &fill_with("one")).unwrap();
        let second = write_copy(
            &project,
            "home",
            &Existing::Unchanged(first),
            &fill_with("two"),
        )
        .unwrap();
        assert_eq!(only_entries(&project.join("critiques")), ["home"]);
        assert_eq!(
            fs::read_to_string(project.join("critiques/home/a.md")).unwrap(),
            "two"
        );
        assert_eq!(digest_dir(&project.join("critiques/home")).unwrap(), second);
    }

    #[test]
    fn a_failed_swap_restores_the_old_folder_and_leaves_no_temporary_folders() {
        let project = temp_dir("swap-fail");
        let first = write_copy(&project, "home", &Existing::Nothing, &fill_with("one")).unwrap();
        let calls = std::cell::Cell::new(0);
        let result = write_copy_with(
            &project,
            "home",
            &Existing::Unchanged(first.clone()),
            &fill_with("two"),
            &|from, to| {
                calls.set(calls.get() + 1);
                if calls.get() == 2 {
                    Err(io::Error::other("disk full"))
                } else {
                    fs::rename(from, to)
                }
            },
        );
        assert!(matches!(result, Err(CopyError::Failed(_))));
        assert_eq!(only_entries(&project.join("critiques")), ["home"]);
        assert_eq!(digest_dir(&project.join("critiques/home")).unwrap(), first);
    }

    #[test]
    fn a_copy_changed_after_the_digest_was_known_is_not_removed() {
        let project = temp_dir("swap-changed");
        let first = write_copy(&project, "home", &Existing::Nothing, &fill_with("one")).unwrap();
        fs::write(project.join("critiques/home/a.md"), "edited").unwrap();
        let result = write_copy(
            &project,
            "home",
            &Existing::Unchanged(first),
            &fill_with("two"),
        );
        assert_eq!(result, Err(CopyError::Changed));
        assert_eq!(only_entries(&project.join("critiques")), ["home"]);
        assert_eq!(
            fs::read_to_string(project.join("critiques/home/a.md")).unwrap(),
            "edited"
        );
        let result = write_copy(&project, "home", &Existing::Nothing, &fill_with("two"));
        assert!(matches!(result, Err(CopyError::Failed(_))));
        assert_eq!(only_entries(&project.join("critiques")), ["home"]);
    }

    // 2.7 ------------------------------------------------------------------------------------

    #[test]
    fn files_list_design_md_and_top_level_steering_files_only() {
        let runs = temp_dir("files-runs");
        let project = temp_dir("files");
        for name in [
            "DESIGN.md",
            "UX-STEERING.md",
            "brand-steering.md",
            "notes.md",
        ] {
            fs::write(project.join(name), "x").unwrap();
        }
        fs::create_dir_all(project.join("docs")).unwrap();
        fs::write(project.join("docs/deep-steering.md"), "x").unwrap();
        let state = read_project(&runs, &project);
        assert!(state.has_design);
        assert_eq!(
            state.files,
            ["DESIGN.md", "brand-steering.md", "UX-STEERING.md"]
        );
    }

    #[test]
    fn a_missing_folder_is_reported_as_missing() {
        let runs = temp_dir("missing-runs");
        let state = read_project(&runs, &runs.join("nope"));
        assert!(state.missing);
    }

    #[test]
    fn link_status_covers_current_changed_and_newer_runs() {
        let runs = temp_dir("status-runs");
        let project = temp_dir("status");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 50, "v1");
        let links = [link("u", "home", "Home")];
        save_project(&runs, &project, &links).unwrap();

        let state = read_project(&runs, &project);
        let home = &state.links[0];
        assert!(home.copy_exists && home.unchanged && home.has_run && !home.newer_run);
        assert!(state.manifest_digest.is_some());

        make_run(
            &runs,
            "home-design-critique-1",
            "u",
            "home",
            "Home",
            1,
            "v2",
        );
        assert!(read_project(&runs, &project).links[0].newer_run);

        fs::write(
            project.join("critiques/home/home-design-critique.md"),
            "edited",
        )
        .unwrap();
        let changed = &read_project(&runs, &project).links[0];
        assert!(changed.copy_exists && !changed.unchanged);

        fs::remove_dir_all(project.join("critiques/home")).unwrap();
        let gone = &read_project(&runs, &project).links[0];
        assert!(!gone.copy_exists && !gone.unchanged);
    }

    #[test]
    fn an_unreadable_manifest_is_reported_with_the_files_still_listed() {
        let runs = temp_dir("unreadable-runs");
        let project = temp_dir("unreadable");
        fs::write(project.join("DESIGN.md"), "x").unwrap();
        fs::write(project.join(MANIFEST_FILE), "{").unwrap();
        let state = read_project(&runs, &project);
        assert!(state.manifest_error.is_some());
        assert!(state.has_design);
    }

    // 2.8 ------------------------------------------------------------------------------------

    #[test]
    fn first_save_writes_both_copies_without_private_files() {
        let runs = temp_dir("save-runs");
        let project = temp_dir("save");
        make_run(
            &runs,
            "home-design-critique",
            "u1",
            "home",
            "Home",
            5,
            "home",
        );
        make_run(
            &runs,
            "checkout-design-critique",
            "u2",
            "checkout",
            "Checkout",
            6,
            "co",
        );
        let result = save_project(
            &runs,
            &project,
            &[
                link("u1", "home", "Home"),
                link("u2", "checkout", "Checkout"),
            ],
        )
        .unwrap();
        assert_eq!(statuses(&result), [LinkStatus::Copied, LinkStatus::Copied]);
        assert_eq!(manifest_of(&project).critiques.len(), 2);
        let home = project.join("critiques/home");
        assert!(home.join("home-design-critique.md").is_file());
        assert!(home.join("source.json").is_file());
        assert!(home.join("x-figma-comments.json").is_file());
        assert!(home.join("screens/1-a.png").is_file());
        assert!(!home.join("outbox.json").exists());
        assert!(!home.join("screens/pins.json").exists());
        assert!(project.join("critiques/checkout").is_dir());
    }

    #[test]
    fn saving_with_nothing_new_rewrites_nothing() {
        let runs = temp_dir("nothing-runs");
        let project = temp_dir("nothing");
        make_run(
            &runs,
            "home-design-critique",
            "u",
            "home",
            "Home",
            5,
            "home",
        );
        let links = [link("u", "home", "Home")];
        save_project(&runs, &project, &links).unwrap();
        let marker = project.join("critiques/home/marker");
        let before = fs::metadata(project.join("critiques/home/home-design-critique.md"))
            .unwrap()
            .modified()
            .unwrap();
        let manifest_before = fs::read(project.join(MANIFEST_FILE)).unwrap();
        let result = save_project(&runs, &project, &links).unwrap();
        assert_eq!(statuses(&result), [LinkStatus::Current]);
        assert!(!marker.exists());
        assert_eq!(
            fs::metadata(project.join("critiques/home/home-design-critique.md"))
                .unwrap()
                .modified()
                .unwrap(),
            before
        );
        assert_eq!(
            fs::read(project.join(MANIFEST_FILE)).unwrap(),
            manifest_before
        );
    }

    #[test]
    fn a_newer_run_replaces_an_unchanged_copy_and_a_changed_copy_is_left() {
        let runs = temp_dir("newer-runs");
        let project = temp_dir("newer");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 50, "v1");
        let links = [link("u", "home", "Home")];
        save_project(&runs, &project, &links).unwrap();

        make_run(
            &runs,
            "home-design-critique-1",
            "u",
            "home",
            "Home",
            1,
            "v2",
        );
        let result = save_project(&runs, &project, &links).unwrap();
        assert_eq!(statuses(&result), [LinkStatus::Replaced]);
        assert!(project
            .join("critiques/home/home-design-critique-1.md")
            .is_file());
        assert!(!project
            .join("critiques/home/home-design-critique.md")
            .exists());

        make_run(
            &runs,
            "home-design-critique-2",
            "u",
            "home",
            "Home",
            0,
            "v3",
        );
        fs::write(
            project.join("critiques/home/home-design-critique-1.md"),
            "ticked",
        )
        .unwrap();
        let result = save_project(&runs, &project, &links).unwrap();
        assert_eq!(statuses(&result), [LinkStatus::Changed]);
        assert_eq!(
            fs::read_to_string(project.join("critiques/home/home-design-critique-1.md")).unwrap(),
            "ticked"
        );
    }

    #[test]
    fn deleted_runs_keep_the_copy_and_report_no_run() {
        let runs = temp_dir("norun-runs");
        let project = temp_dir("norun");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        let links = [link("u", "home", "Home")];
        save_project(&runs, &project, &links).unwrap();
        runs::delete_all_runs_in(&runs).unwrap();
        let result = save_project(&runs, &project, &links).unwrap();
        assert_eq!(statuses(&result), [LinkStatus::NoRun]);
        assert!(project
            .join("critiques/home/home-design-critique.md")
            .is_file());
        assert_eq!(manifest_of(&project).critiques.len(), 1);
        assert!(!manifest_of(&project).critiques[0].digest.is_empty());
    }

    #[test]
    fn same_titles_get_different_folders_and_a_user_folder_is_untouched() {
        let runs = temp_dir("names-runs");
        let project = temp_dir("names");
        fs::create_dir_all(project.join("critiques/home")).unwrap();
        fs::write(project.join("critiques/home/mine.md"), "mine").unwrap();
        fs::write(project.join("critiques/notes.md"), "notes").unwrap();
        fs::write(project.join("main.rs"), "code").unwrap();
        make_run(&runs, "a-design-critique", "u1", "a", "Home", 5, "a");
        make_run(&runs, "b-design-critique", "u2", "b", "Home", 6, "b");
        save_project(
            &runs,
            &project,
            &[link("u1", "a", "Home"), link("u2", "b", "Home")],
        )
        .unwrap();
        let folders: Vec<String> = manifest_of(&project)
            .critiques
            .into_iter()
            .map(|entry| entry.folder)
            .collect();
        assert_eq!(folders, ["home-2", "home-3"]);
        assert_eq!(
            fs::read_to_string(project.join("critiques/home/mine.md")).unwrap(),
            "mine"
        );
        assert_eq!(
            fs::read_to_string(project.join("critiques/notes.md")).unwrap(),
            "notes"
        );
        assert_eq!(fs::read_to_string(project.join("main.rs")).unwrap(), "code");
    }

    #[test]
    fn unlinking_drops_the_entry_but_keeps_the_copy() {
        let runs = temp_dir("unlink-runs");
        let project = temp_dir("unlink");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        save_project(&runs, &project, &[link("u", "home", "Home")]).unwrap();
        let before = digest_dir(&project.join("critiques/home")).unwrap();
        save_project(&runs, &project, &[]).unwrap();
        assert!(manifest_of(&project).critiques.is_empty());
        assert_eq!(digest_dir(&project.join("critiques/home")).unwrap(), before);
        assert_eq!(runs::list_runs_in(&runs).len(), 1);
    }

    #[test]
    fn an_unreadable_manifest_blocks_saving_and_writes_nothing() {
        let runs = temp_dir("blocked-runs");
        let project = temp_dir("blocked");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        fs::write(project.join(MANIFEST_FILE), "{ broken").unwrap();
        let error = save_project(&runs, &project, &[link("u", "home", "Home")]).unwrap_err();
        assert!(error.contains("cannot be read"));
        assert_eq!(
            fs::read_to_string(project.join(MANIFEST_FILE)).unwrap(),
            "{ broken"
        );
        assert!(!project.join("critiques").exists());
    }

    #[test]
    fn a_tampered_manifest_writes_nothing_for_that_link() {
        let runs = temp_dir("tamper-runs");
        let project = temp_dir("tamper");
        let outside = temp_dir("tamper-outside");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        for folder in ["../outside", "/abs/path"] {
            write_manifest(
                &project,
                &Manifest {
                    version: 1,
                    critiques: vec![ManifestEntry {
                        page_url: "u".into(),
                        run_name: "home".into(),
                        title: "Home".into(),
                        folder: folder.into(),
                        digest: "sha256:x".into(),
                    }],
                },
            )
            .unwrap();
            let result = save_project(&runs, &project, &[link("u", "home", "Home")]).unwrap();
            assert_eq!(statuses(&result), [LinkStatus::Error], "{folder}");
            assert!(result.outcomes[0]
                .message
                .as_ref()
                .unwrap()
                .contains("not allowed"));
            assert_eq!(manifest_of(&project).critiques[0].folder, folder);
        }
        assert!(only_entries(&outside).is_empty());
        assert!(!project.join("critiques").exists());
    }

    #[cfg(unix)]
    #[test]
    fn a_symlinked_critiques_folder_is_not_written_through() {
        let runs = temp_dir("symlink-runs");
        let project = temp_dir("symlink");
        let outside = temp_dir("symlink-outside");
        std::os::unix::fs::symlink(&outside, project.join("critiques")).unwrap();
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        let result = save_project(&runs, &project, &[link("u", "home", "Home")]).unwrap();
        assert_eq!(statuses(&result), [LinkStatus::Error]);
        assert!(only_entries(&outside).is_empty());
    }

    #[test]
    fn saving_never_writes_secrets_into_the_project() {
        let runs = temp_dir("secret-runs");
        let project = temp_dir("secret");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        save_project(&runs, &project, &[link("u", "home", "Home")]).unwrap();
        let text = fs::read_to_string(project.join(MANIFEST_FILE)).unwrap();
        assert!(!text.contains("secret") && !text.to_lowercase().contains("token"));
    }

    #[test]
    fn replace_copy_overwrites_a_changed_copy_with_the_newest_run() {
        let runs = temp_dir("replace-runs");
        let project = temp_dir("replace");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 50, "v1");
        let links = [link("u", "home", "Home")];
        save_project(&runs, &project, &links).unwrap();
        fs::write(
            project.join("critiques/home/home-design-critique.md"),
            "ticked",
        )
        .unwrap();
        make_run(
            &runs,
            "home-design-critique-1",
            "u",
            "home",
            "Home",
            1,
            "v2",
        );
        let outcome = replace_copy(&runs, &project, &links[0]).unwrap();
        assert_eq!(outcome.status, LinkStatus::Replaced);
        assert_eq!(
            fs::read_to_string(project.join("critiques/home/home-design-critique-1.md")).unwrap(),
            "v2"
        );
        assert_eq!(
            statuses(&save_project(&runs, &project, &links).unwrap()),
            [LinkStatus::Current]
        );
    }

    // 2.9 ------------------------------------------------------------------------------------

    #[test]
    fn save_as_into_an_empty_folder_copies_everything_and_leaves_the_source() {
        let runs = temp_dir("as-runs");
        let from = temp_dir("as-from");
        let to = temp_dir("as-to");
        fs::write(from.join("DESIGN.md"), "design").unwrap();
        fs::write(from.join("UX-STEERING.md"), "ux").unwrap();
        fs::write(from.join("notes.md"), "notes").unwrap();
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        let links = [link("u", "home", "Home")];
        save_project(&runs, &from, &links).unwrap();
        let before = digest_dir(&from).unwrap();

        let result = save_project_as(&runs, &from, &to, &links, SaveAsMode::Keep).unwrap();
        assert!(result.conflicts.is_empty());
        assert_eq!(fs::read_to_string(to.join("DESIGN.md")).unwrap(), "design");
        assert_eq!(fs::read_to_string(to.join("UX-STEERING.md")).unwrap(), "ux");
        assert!(!to.join("notes.md").exists());
        assert_eq!(manifest_of(&to).critiques.len(), 1);
        assert!(to.join("critiques/home/home-design-critique.md").is_file());
        assert_eq!(digest_dir(&from).unwrap(), before);
    }

    #[test]
    fn save_as_check_lists_conflicts_and_writes_nothing() {
        let runs = temp_dir("check-runs");
        let from = temp_dir("check-from");
        let to = temp_dir("check-to");
        fs::write(from.join("DESIGN.md"), "mine").unwrap();
        fs::write(to.join("DESIGN.md"), "theirs").unwrap();
        let result = save_project_as(&runs, &from, &to, &[], SaveAsMode::Check).unwrap();
        assert_eq!(result.conflicts, ["DESIGN.md"]);
        assert_eq!(fs::read_to_string(to.join("DESIGN.md")).unwrap(), "theirs");
        assert!(!to.join(MANIFEST_FILE).exists());
    }

    #[test]
    fn keep_and_replace_decide_the_fate_of_existing_files() {
        let runs = temp_dir("kr-runs");
        let from = temp_dir("kr-from");
        let to = temp_dir("kr-to");
        fs::write(from.join("DESIGN.md"), "mine").unwrap();
        fs::write(to.join("DESIGN.md"), "theirs").unwrap();
        save_project_as(&runs, &from, &to, &[], SaveAsMode::Keep).unwrap();
        assert_eq!(fs::read_to_string(to.join("DESIGN.md")).unwrap(), "theirs");
        save_project_as(&runs, &from, &to, &[], SaveAsMode::Replace).unwrap();
        assert_eq!(fs::read_to_string(to.join("DESIGN.md")).unwrap(), "mine");
        assert_eq!(only_entries(&to), ["DESIGN.md", MANIFEST_FILE]);
    }

    #[test]
    fn a_moved_folder_is_recognized_and_its_copies_are_unchanged() {
        let runs = temp_dir("moved-runs");
        let old = temp_dir("moved-old");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        let links = [link("u", "home", "Home")];
        save_project(&runs, &old, &links).unwrap();
        fs::write(old.join("DESIGN.md"), "d").unwrap();
        let new = temp_dir("moved-new");
        fs::remove_dir_all(&new).unwrap();
        fs::rename(&old, &new).unwrap();

        let result = save_project_as(&runs, &old, &new, &links, SaveAsMode::Keep).unwrap();
        assert_eq!(result.outcomes[0].status, LinkStatus::Current);
        assert!(result.conflicts.is_empty());
        let state = read_project(&runs, &new);
        assert!(state.links[0].unchanged);
        assert_eq!(fs::read_to_string(new.join("DESIGN.md")).unwrap(), "d");
    }

    #[test]
    fn save_as_takes_the_old_copy_when_the_run_is_gone_and_leaves_changed_copies() {
        let runs = temp_dir("fallback-runs");
        let from = temp_dir("fallback-from");
        let to = temp_dir("fallback-to");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        let links = [link("u", "home", "Home")];
        save_project(&runs, &from, &links).unwrap();
        runs::delete_all_runs_in(&runs).unwrap();
        let result = save_project_as(&runs, &from, &to, &links, SaveAsMode::Keep).unwrap();
        assert_eq!(result.outcomes[0].status, LinkStatus::Copied);
        assert!(read_project(&runs, &to).links[0].unchanged);

        let other = temp_dir("fallback-other");
        let seeded = save_project_as(&runs, &from, &other, &links, SaveAsMode::Keep).unwrap();
        fs::write(
            other.join("critiques/home/home-design-critique.md"),
            "edited",
        )
        .unwrap();
        let check = save_project_as(&runs, &from, &other, &links, SaveAsMode::Check).unwrap();
        assert_eq!(check.conflicts, ["critiques/home"]);
        let keep = save_project_as(&runs, &from, &other, &links, SaveAsMode::Keep).unwrap();
        assert_eq!(
            fs::read_to_string(other.join("critiques/home/home-design-critique.md")).unwrap(),
            "edited"
        );
        assert_eq!(seeded.links.len(), 1);
        assert_eq!(keep.links.len(), 1);
    }

    #[test]
    fn save_as_does_not_touch_unclaimed_folders_and_needs_two_folders() {
        let runs = temp_dir("unclaimed-runs");
        let from = temp_dir("unclaimed-from");
        let to = temp_dir("unclaimed-to");
        fs::create_dir_all(to.join("critiques/other")).unwrap();
        fs::write(to.join("critiques/other/x.md"), "x").unwrap();
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        save_project_as(
            &runs,
            &from,
            &to,
            &[link("u", "home", "Home")],
            SaveAsMode::Replace,
        )
        .unwrap();
        assert_eq!(
            fs::read_to_string(to.join("critiques/other/x.md")).unwrap(),
            "x"
        );
        assert!(save_project_as(&runs, &to, &to, &[], SaveAsMode::Keep).is_err());
        assert!(save_project_as(&runs, &from, &to.join("missing"), &[], SaveAsMode::Keep).is_err());
    }

    #[test]
    fn save_as_works_when_the_source_folder_is_gone() {
        let runs = temp_dir("gone-runs");
        let to = temp_dir("gone-to");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        let missing = to.join("..").join("ds-does-not-exist");
        let result = save_project_as(
            &runs,
            &missing,
            &to,
            &[link("u", "home", "Home")],
            SaveAsMode::Keep,
        )
        .unwrap();
        assert_eq!(result.outcomes[0].status, LinkStatus::Copied);
    }

    // 2.10 -----------------------------------------------------------------------------------

    #[test]
    fn a_new_run_updates_every_saved_project_that_links_the_page() {
        let runs = temp_dir("upd-runs");
        let web = temp_dir("upd-web");
        let mobile = temp_dir("upd-mobile");
        let unrelated = temp_dir("upd-unrelated");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 50, "v1");
        let links = [link("u", "home", "Home")];
        save_project(&runs, &web, &links).unwrap();
        save_project(&runs, &mobile, &links).unwrap();
        save_project(&runs, &unrelated, &[]).unwrap();
        let outbox_before = fs::read(runs.join("home-design-critique/outbox.json")).unwrap();

        make_run(
            &runs,
            "home-design-critique-1",
            "u",
            "home",
            "Home",
            1,
            "v2",
        );
        let paths: Vec<String> = [&web, &mobile, &unrelated]
            .iter()
            .map(|path| path.display().to_string())
            .collect();
        let updates = update_linked_projects(&runs, "home-design-critique-1", &paths).unwrap();
        assert_eq!(updates.len(), 2);
        assert!(updates
            .iter()
            .all(|update| update.status == UpdateStatus::Updated));
        for project in [&web, &mobile] {
            assert!(project
                .join("critiques/home/home-design-critique-1.md")
                .is_file());
            assert!(read_project(&runs, project).links[0].unchanged);
        }
        assert!(!unrelated.join("critiques").exists());
        assert_eq!(
            fs::read(runs.join("home-design-critique/outbox.json")).unwrap(),
            outbox_before
        );
        assert!(!runs
            .join("home-design-critique-1/design-steering.json")
            .exists());
    }

    #[test]
    fn update_skips_changed_copies_missing_folders_and_unreadable_manifests() {
        let runs = temp_dir("skip-runs");
        let edited = temp_dir("skip-edited");
        let gone = temp_dir("skip-gone");
        let broken = temp_dir("skip-broken");
        let fine = temp_dir("skip-fine");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 50, "v1");
        let links = [link("u", "home", "Home")];
        for project in [&edited, &gone, &fine] {
            save_project(&runs, project, &links).unwrap();
        }
        fs::write(
            edited.join("critiques/home/home-design-critique.md"),
            "ticked",
        )
        .unwrap();
        fs::remove_dir_all(&gone).unwrap();
        fs::write(broken.join(MANIFEST_FILE), "{").unwrap();

        make_run(
            &runs,
            "home-design-critique-1",
            "u",
            "home",
            "Home",
            1,
            "v2",
        );
        let paths: Vec<String> = [&edited, &gone, &broken, &fine]
            .iter()
            .map(|path| path.display().to_string())
            .collect();
        let updates = update_linked_projects(&runs, "home-design-critique-1", &paths).unwrap();
        let status: Vec<UpdateStatus> = updates.iter().map(|update| update.status).collect();
        assert_eq!(
            status,
            [
                UpdateStatus::Changed,
                UpdateStatus::MissingFolder,
                UpdateStatus::UnreadableManifest,
                UpdateStatus::Updated
            ]
        );
        assert_eq!(
            fs::read_to_string(edited.join("critiques/home/home-design-critique.md")).unwrap(),
            "ticked"
        );
        assert!(fine
            .join("critiques/home/home-design-critique-1.md")
            .is_file());
    }

    #[test]
    fn an_unsaved_link_is_not_written_by_an_update() {
        let runs = temp_dir("unsaved-runs");
        let project = temp_dir("unsaved");
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        let updates = update_linked_projects(
            &runs,
            "home-design-critique",
            &[project.display().to_string()],
        )
        .unwrap();
        assert!(updates.is_empty());
        assert!(only_entries(&project).is_empty());
    }

    // 2.11 -----------------------------------------------------------------------------------

    #[test]
    fn design_md_is_created_once_and_never_overwritten() {
        let project = temp_dir("design");
        create_design_md(&project, b"first").unwrap();
        assert!(create_design_md(&project, b"second").is_err());
        assert_eq!(
            fs::read_to_string(project.join(DESIGN_FILE)).unwrap(),
            "first"
        );
        let other = temp_dir("design-big");
        assert!(create_design_md(&other, &vec![b'a'; MAX_DESIGN_BYTES + 1]).is_err());
        assert!(!other.join(DESIGN_FILE).exists());
    }

    #[test]
    fn only_project_items_can_be_opened() {
        let runs = temp_dir("open-runs");
        let project = temp_dir("open");
        fs::write(project.join("DESIGN.md"), "d").unwrap();
        fs::write(project.join("UX-STEERING.md"), "u").unwrap();
        fs::write(project.join("notes.md"), "n").unwrap();
        make_run(&runs, "home-design-critique", "u", "home", "Home", 5, "v1");
        save_project(&runs, &project, &[link("u", "home", "Home")]).unwrap();

        assert_eq!(resolve_project_item(&project, "").unwrap(), project);
        assert!(resolve_project_item(&project, "DESIGN.md").is_ok());
        assert!(resolve_project_item(&project, "UX-STEERING.md").is_ok());
        assert!(resolve_project_item(&project, "critiques/home").is_ok());
        for bad in [
            "notes.md",
            "../x",
            "../DESIGN.md",
            "critiques/other",
            "critiques/../DESIGN.md",
            "critiques",
        ] {
            assert!(resolve_project_item(&project, bad).is_err(), "{bad}");
        }
    }
}
