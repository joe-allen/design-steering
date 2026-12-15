import { Channel, invoke } from '@tauri-apps/api/core';

// Thin wrappers over the Rust commands so screens can be tested with a mock of this module.
export const detectNode = (nodePath) => invoke('detect_node', { nodePath: nodePath || null });

export function startRun({ replaceRunId = null, ...settings }, onEvent) {
  const channel = new Channel();
  channel.onmessage = onEvent;
  return invoke('start_run', { settings: { ...settings, replaceRunId }, onEvent: channel });
}

export function savePartialExport(candidateId, onEvent) {
  const channel = new Channel();
  channel.onmessage = onEvent;
  return invoke('save_partial_export', { candidateId, onEvent: channel });
}

export const discardPartialExport = (candidateId) => invoke('discard_partial_export', { candidateId });

export const listRuns = () => invoke('list_runs');
export const readRun = (id) => invoke('read_run', { id });
export const readThreads = (id) => invoke('read_threads', { id });
export const readOutbox = (id) => invoke('read_outbox', { id });
export const queueReply = (id, revision, rootId, text) => invoke('queue_reply', { id, revision, rootId, text });
export const queueDone = (id, revision, rootId) => invoke('queue_done', { id, revision, rootId });
export const editReply = (id, revision, actionId, text) => invoke('edit_reply', { id, revision, actionId, text });
export const discardAction = (id, revision, actionId) => invoke('discard_action', { id, revision, actionId });
export const retryUncertain = (id, revision, actionId, verified) =>
  invoke('retry_uncertain', { id, revision, actionId, verified });

export function pushRun(id, revision, settings, onEvent) {
  const channel = new Channel();
  channel.onmessage = onEvent;
  return invoke('push_run', { id, revision, settings, onEvent: channel });
}

export const copyRun = (id, dest) => invoke('copy_run', { id, dest });
export const deleteRun = (id) => invoke('delete_run', { id });
export const deleteAllRuns = () => invoke('delete_all_runs');

export const listPages = () => invoke('list_pages');
export const readProject = (path) => invoke('read_project', { path });
export const saveProject = (path, links) => invoke('save_project', { path, links });
export const replaceCopy = (path, link) => invoke('replace_copy', { path, link });
export const saveProjectAs = (from, to, links, mode) => invoke('save_project_as', { from, to, links, mode });
export const updateLinkedProjects = (runId, paths) => invoke('update_linked_projects', { runId, paths });
export const lintDesign = (path, nodePath) => invoke('lint_design', { path, nodePath: nodePath || null });
export const createDesignMd = (path, content) => invoke('create_design_md', { path, content });
export const listStarters = (nodePath) => invoke('list_starters', { nodePath: nodePath || null });
export const useStarter = (path, id, nodePath) => invoke('use_starter', { path, id, nodePath: nodePath || null });
export const openProjectItem = (path, name) => invoke('open_project_item', { path, name });
