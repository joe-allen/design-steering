import { load } from '@tauri-apps/plugin-store';

// A separate file from settings.json, so saving Settings or deleting runs never touches projects.
const FILE = 'projects.json';
const KEY = 'projects';

/** The identity of a link: a page URL and run name, compared exactly. */
export const linkKey = (link) => JSON.stringify([link.pageUrl, link.runName]);

const plainLink = ({ pageUrl, runName, title }) => ({ pageUrl, runName, title: title ?? '' });
const sameLinks = (a, b) => {
  const keys = new Set(a.map(linkKey));
  return a.length === b.length && keys.size === a.length && b.every((link) => keys.has(linkKey(link)));
};

/** A trailing separator must not make one folder look like two. */
export function normalizePath(path) {
  const trimmed = path.length > 1 ? path.replace(/[\\/]+$/, '') : path;
  return trimmed || path;
}

/** The project's name: the last part of its folder path. */
export const projectName = (path) => normalizePath(path).split(/[\\/]/).pop() || path;

async function readAll() {
  const store = await load(FILE, { autoSave: false });
  const data = await store.get(KEY);
  return { store, projects: Array.isArray(data?.projects) ? data.projects : [] };
}

async function writeAll(store, projects) {
  await store.set(KEY, { version: 1, projects });
  await store.save();
}

async function update(change) {
  const { store, projects } = await readAll();
  const next = change(projects);
  await writeAll(store, next);
  return next;
}

export async function listProjects() {
  const { projects } = await readAll();
  return [...projects].sort((a, b) => (b.usedMs ?? 0) - (a.usedMs ?? 0));
}

/** Adds a folder unless it is already listed. Returns the project either way. */
export async function addProject(path) {
  const normalized = normalizePath(path);
  let project;
  await update((projects) => {
    project = projects.find((item) => item.path === normalized);
    if (project) return projects;
    project = { path: normalized, draft: [], saved: null, usedMs: Date.now() };
    return [...projects, project];
  });
  return project;
}

export async function removeProject(path) {
  await update((projects) => projects.filter((item) => item.path !== path));
}

export async function removeAllProjects() {
  await update(() => []);
}

function patch(path, changes) {
  return update((projects) => projects.map((item) => (item.path === path ? { ...item, ...changes } : item)));
}

/** Marks a project as just edited, so it sorts first. */
export const touchProject = (path) => patch(path, { usedMs: Date.now() });

/** The links the user is editing, not yet written to the folder. */
export async function setDraft(path, links) {
  await patch(path, { draft: links.map(plainLink) });
}

/** The links and manifest digest last read from, or written to, the folder. */
export async function setSaved(path, links, manifestDigest) {
  await patch(path, { saved: { links: links.map(plainLink), manifestDigest: manifestDigest ?? null } });
}

/** Saved links become the draft too: after Save, or after adopting the folder's links. */
export async function setLinks(path, links, manifestDigest) {
  const plain = links.map(plainLink);
  await patch(path, { draft: plain, saved: { links: plain, manifestDigest: manifestDigest ?? null } });
}

/** Keeps projects whose name or folder path contains the text, ignoring case. */
export function filterProjects(projects, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return projects;
  return projects.filter(
    (project) =>
      projectName(project.path).toLowerCase().includes(needle) || project.path.toLowerCase().includes(needle),
  );
}

/** Points a project at another folder after Save As, dropping any entry already listed for it. */
export async function replacePath(from, to) {
  const target = normalizePath(to);
  await update((projects) => {
    const moved = projects.find((item) => item.path === from);
    if (!moved) return projects;
    return projects
      .filter((item) => item.path !== target || item.path === from)
      .map((item) => (item.path === from ? { ...item, path: target } : item));
  });
}

export const savedLinks = (project) => project.saved?.links ?? [];

/** Whether the draft links differ from the saved ones. */
export const draftChanged = (project) => !sameLinks(project.draft ?? [], savedLinks(project));

/**
 * Unsaved when the links were edited, or when a linked page has a newer run than its copy and
 * the copy is still what the app wrote. `linkStates` is `read_project`'s `links`.
 */
export function isUnsaved(project, linkStates = []) {
  return draftChanged(project) || linkStates.some((state) => state.newerRun && state.unchanged);
}
