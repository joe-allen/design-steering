import { beforeEach, describe, expect, test, vi } from 'vitest';
import { disk } from '../test/fake-store.js';

vi.mock('@tauri-apps/plugin-store', async () => import('../test/fake-store.js'));

const {
  addProject,
  draftChanged,
  filterProjects,
  isUnsaved,
  listProjects,
  projectName,
  removeProject,
  replacePath,
  setDraft,
  setLinks,
  setSaved,
  touchProject,
} = await import('./projects.js');

const HOME = { pageUrl: 'https://www.figma.com/design/A/f?node-id=1-1', runName: 'home', title: 'Home' };
const CHECKOUT = { pageUrl: 'https://www.figma.com/design/A/f?node-id=2-2', runName: 'checkout', title: 'Checkout' };

beforeEach(() => disk.clear());

describe('project list', () => {
  test('adds, deduplicates by path, and removes', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    await addProject('/code/acme-web');
    await addProject('/code/acme-web/');
    vi.setSystemTime(2000);
    await addProject('/code/acme-mobile');
    vi.useRealTimers();
    expect((await listProjects()).map((project) => project.path)).toEqual(['/code/acme-mobile', '/code/acme-web']);
    await removeProject('/code/acme-web');
    expect((await listProjects()).map((project) => project.path)).toEqual(['/code/acme-mobile']);
  });

  test('lists most recently used first, with an entry lacking usedMs last', async () => {
    disk.set('projects', {
      version: 1,
      projects: [
        { path: '/code/old', draft: [], saved: null },
        { path: '/code/a', draft: [], saved: null, usedMs: 10 },
        { path: '/code/b', draft: [], saved: null, usedMs: 20 },
      ],
    });
    expect((await listProjects()).map((project) => project.path)).toEqual(['/code/b', '/code/a', '/code/old']);
    await touchProject('/code/old');
    expect((await listProjects())[0].path).toBe('/code/old');
  });

  test('only adding a project or touching it after an edit changes its place in the list', async () => {
    disk.set('projects', {
      version: 1,
      projects: [
        { path: '/code/a', draft: [], saved: null, usedMs: 5 },
        { path: '/code/b', draft: [], saved: null, usedMs: 9 },
      ],
    });
    await setLinks('/code/a', [HOME], 'd');
    await setSaved('/code/a', [HOME], 'e');
    expect((await listProjects()).map((p) => p.path)).toEqual(['/code/b', '/code/a']);
    await touchProject('/code/a');
    expect((await listProjects())[0].path).toBe('/code/a');
  });

  test('filters by name and by path, and returns nothing when none match', () => {
    const list = [{ path: '/work/Acme-Web' }, { path: '/code/mobile' }];
    expect(filterProjects(list, ' acme ').map((p) => p.path)).toEqual(['/work/Acme-Web']);
    expect(filterProjects(list, '/code').map((p) => p.path)).toEqual(['/code/mobile']);
    expect(filterProjects(list, 'zzz')).toEqual([]);
    expect(filterProjects(list, '')).toBe(list);
  });

  test('names a project after its folder', () => {
    expect(projectName('/code/acme-web/')).toBe('acme-web');
  });

  test('never touches settings.json keys', async () => {
    disk.set('token', 'figd_secret');
    await addProject('/code/acme-web');
    expect(disk.get('token')).toBe('figd_secret');
    expect([...disk.keys()].sort()).toEqual(['projects', 'token']);
  });
});

describe('draft and saved links', () => {
  test('a new link is unsaved until saved', async () => {
    await addProject('/p');
    await setDraft('/p', [HOME]);
    let [project] = await listProjects();
    expect(draftChanged(project)).toBe(true);
    expect(isUnsaved(project)).toBe(true);

    await setSaved('/p', [HOME], 'sha256:1');
    [project] = await listProjects();
    expect(isUnsaved(project)).toBe(false);
    expect(project.saved.manifestDigest).toBe('sha256:1');
  });

  test('order does not matter and removal counts as a change', async () => {
    await addProject('/p');
    await setLinks('/p', [HOME, CHECKOUT], 'sha256:1');
    await setDraft('/p', [CHECKOUT, HOME]);
    let [project] = await listProjects();
    expect(draftChanged(project)).toBe(false);
    await setDraft('/p', [HOME]);
    [project] = await listProjects();
    expect(draftChanged(project)).toBe(true);
  });

  test('a newer run is unsaved only while the copy is unchanged', async () => {
    await addProject('/p');
    await setLinks('/p', [HOME], 'sha256:1');
    const [project] = await listProjects();
    expect(isUnsaved(project, [{ newerRun: true, unchanged: true }])).toBe(true);
    expect(isUnsaved(project, [{ newerRun: true, unchanged: false }])).toBe(false);
    expect(isUnsaved(project, [{ newerRun: false, unchanged: true }])).toBe(false);
  });
});

describe('replacePath', () => {
  test('moves a project and drops a duplicate entry for the target', async () => {
    await addProject('/old');
    await addProject('/new');
    await setLinks('/old', [HOME], 'sha256:1');
    await replacePath('/old', '/new');
    const projects = await listProjects();
    expect(projects).toHaveLength(1);
    expect(projects[0].path).toBe('/new');
    expect(projects[0].saved.links[0].runName).toBe('home');
  });
});
