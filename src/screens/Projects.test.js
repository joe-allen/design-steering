import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { disk } from '../test/fake-store.js';

vi.mock('@tauri-apps/plugin-store', async () => import('../test/fake-store.js'));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({ onFocusChanged: (handler) => ((focus = handler), Promise.resolve(() => {})) }),
}));
vi.mock('$lib/api.js', () => ({
  listPages: vi.fn(),
  readProject: vi.fn(),
  saveProject: vi.fn(),
  replaceCopy: vi.fn(),
  saveProjectAs: vi.fn(),
  lintDesign: vi.fn(),
  createDesignMd: vi.fn(),
  listStarters: vi.fn(),
  useStarter: vi.fn(),
  openProjectItem: vi.fn(),
  readRun: vi.fn(),
  readThreads: vi.fn(),
  readOutbox: vi.fn(),
  startRun: vi.fn(),
  updateLinkedProjects: vi.fn(),
}));

let focus;
const api = await import('$lib/api.js');
const { open } = await import('@tauri-apps/plugin-dialog');
const { session } = await import('$lib/session.svelte.js');
const { default: Projects } = await import('./Projects.svelte');

const HOME = { pageUrl: 'https://www.figma.com/design/A/f?node-id=1-1', runName: 'home', title: 'Home' };
const CHECKOUT = { pageUrl: 'https://www.figma.com/design/A/f?node-id=2-2', runName: 'checkout', title: 'Checkout' };
const page = (link, extra = {}) => ({
  ...link,
  newestRunId: `${link.runName}-design-critique`,
  modifiedMs: new Date('2026-11-10T12:00:00').getTime(),
  partial: false,
  ...extra,
});
const folderState = (overrides = {}) => ({
  missing: false,
  files: ['DESIGN.md'],
  hasDesign: true,
  links: [],
  manifestDigest: null,
  manifestError: null,
  ...overrides,
});
const linkState = (link, overrides = {}) => ({
  ...link,
  folder: link.runName,
  copyExists: true,
  unchanged: true,
  newerRun: false,
  hasRun: true,
  error: null,
  ...overrides,
});
const findings = (list = [], summary = { errors: 0, warnings: list.length, infos: 0 }) => ({
  kind: 'findings',
  findings: list,
  summary,
});

function addProjectToDisk(path, { draft = [], saved = { links: draft, manifestDigest: 'sha256:1' } } = {}) {
  const projects = disk.get('projects')?.projects ?? [];
  disk.set('projects', { version: 1, projects: [...projects, { path, draft, saved }] });
}

beforeEach(() => {
  disk.clear();
  focus = undefined;
  for (const fn of Object.values(api)) fn.mockReset();
  vi.mocked(open).mockReset();
  api.listPages.mockResolvedValue([page(HOME), page(CHECKOUT)]);
  api.readProject.mockResolvedValue(folderState());
  api.lintDesign.mockResolvedValue(findings());
  api.readOutbox.mockResolvedValue({ revision: 0, actions: [] });
  api.openProjectItem.mockResolvedValue();
  Object.assign(session, {
    screen: 'projects',
    projectPath: null,
    creatingProject: false,
    run: null,
    running: false,
    queueBusy: false,
    pendingCandidate: null,
    syncPrompt: null,
    error: null,
    projectUpdates: null,
  });
});

describe('projects list', () => {
  test('lists projects by folder name and path', async () => {
    addProjectToDisk('/code/acme-web');
    addProjectToDisk('/code/acme-mobile');
    render(Projects);
    expect(await screen.findByText('acme-web')).toBeTruthy();
    expect(screen.getByText('acme-mobile')).toBeTruthy();
    expect(screen.getByText('/code/acme-web')).toBeTruthy();
  });

  test('filters by name or path, shows a message when nothing matches, and lists the most recently used first', async () => {
    disk.set('projects', {
      version: 1,
      projects: [
        { path: '/code/acme-web', draft: [], saved: null, usedMs: 1 },
        { path: '/work/mobile', draft: [], saved: null, usedMs: 2 },
      ],
    });
    render(Projects);
    await screen.findByText('mobile');
    expect(
      screen
        .getAllByRole('button', { name: /^Remove .+ from the list$/ })
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Remove mobile from the list', 'Remove acme-web from the list']);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'ACME');
    expect(screen.queryByText('mobile')).toBeNull();
    expect(screen.getByText('acme-web')).toBeTruthy();
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Search' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), '/work');
    expect(screen.getByText('mobile')).toBeTruthy();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'zzz');
    expect(screen.getByText('No projects match “/workzzz”.')).toBeTruthy();
  });

  test('says there are no projects', async () => {
    render(Projects);
    expect(await screen.findByText('Click the plus icon to add projects.')).toBeTruthy();
  });

  test('removing a project forgets it and changes nothing in its folder', async () => {
    addProjectToDisk('/code/acme-web');
    render(Projects);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove acme-web from the list' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove project?' });
    expect(dialog.textContent).toContain('Remove “acme-web” from the list?');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes' }));
    expect(await screen.findByText('Click the plus icon to add projects.')).toBeTruthy();
    expect(disk.get('projects').projects).toEqual([]);
    for (const fn of [api.saveProject, api.createDesignMd, api.saveProjectAs, api.replaceCopy]) {
      expect(fn).not.toHaveBeenCalled();
    }
  });

  test('dismissing the removal dialog keeps the project', async () => {
    addProjectToDisk('/code/acme-web');
    render(Projects);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove acme-web from the list' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove project?' });
    expect(dialog.open).toBe(true);
    dialog.dispatchEvent(new Event('cancel'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(disk.get('projects').projects).toHaveLength(1);
  });

  test('Remove all asks first, then empties the list without touching the folders', async () => {
    addProjectToDisk('/code/acme-web');
    addProjectToDisk('/code/acme-mobile');
    render(Projects);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove all' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove all projects?' });
    expect(disk.get('projects').projects).toHaveLength(2);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes' }));
    expect(await screen.findByText('Click the plus icon to add projects.')).toBeTruthy();
    expect(disk.get('projects').projects).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Remove all' })).toBeNull();
    for (const fn of [api.saveProject, api.createDesignMd, api.saveProjectAs, api.replaceCopy]) {
      expect(fn).not.toHaveBeenCalled();
    }
  });
});

describe('new project', () => {
  test('the toolbar + opens the New project form and hides itself', async () => {
    render(Projects);
    await userEvent.click(await screen.findByRole('button', { name: 'New project' }));
    expect(await screen.findByRole('button', { name: 'Choose folder' })).toBeTruthy();
    expect(session.creatingProject).toBe(true);
    expect(screen.queryByRole('button', { name: 'New project' })).toBeNull();
  });

  async function startNew() {
    session.creatingProject = true;
    render(Projects);
    await userEvent.click(screen.getByRole('button', { name: 'Choose folder' }));
  }

  test('a cancelled chooser creates nothing and shows no error', async () => {
    vi.mocked(open).mockResolvedValue(null);
    await startNew();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(disk.get('projects')).toBeUndefined();
  });

  test('a folder with a DESIGN.md is created without writing it', async () => {
    vi.mocked(open).mockResolvedValue('/code/acme-web');
    await startNew();
    await userEvent.click(await screen.findByRole('button', { name: 'Create project' }));
    await waitFor(() => expect(session.projectPath).toBe('/code/acme-web'));
    expect(api.createDesignMd).not.toHaveBeenCalled();
    expect(api.saveProject).not.toHaveBeenCalled();
    expect(disk.get('projects').projects[0].path).toBe('/code/acme-web');
  });

  test('an already listed folder opens the existing project', async () => {
    addProjectToDisk('/code/acme-web');
    vi.mocked(open).mockResolvedValue('/code/acme-web/');
    await startNew();
    await waitFor(() => expect(session.projectPath).toBe('/code/acme-web'));
    expect(disk.get('projects').projects).toHaveLength(1);
  });

  test('without a DESIGN.md it offers scratch or a starter and writes nothing yet', async () => {
    vi.mocked(open).mockResolvedValue('/code/new');
    api.readProject.mockResolvedValue(folderState({ hasDesign: false, files: [] }));
    await startNew();
    expect(await screen.findByRole('button', { name: 'Start from scratch' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Use a starter' })).toBeTruthy();
    expect(api.createDesignMd).not.toHaveBeenCalled();
  });

  test('scratch asks for the missing name, then writes the file', async () => {
    vi.mocked(open).mockResolvedValue('/code/new');
    api.readProject.mockResolvedValue(folderState({ hasDesign: false, files: [] }));
    api.createDesignMd.mockResolvedValue();
    await startNew();
    await userEvent.click(await screen.findByRole('button', { name: 'Start from scratch' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create DESIGN.md' }));
    expect(screen.getByText('Enter a design name.')).toBeTruthy();
    expect(api.createDesignMd).not.toHaveBeenCalled();

    await userEvent.type(screen.getByRole('textbox', { name: /Design name/ }), 'Acme');
    await userEvent.click(screen.getByRole('button', { name: 'Create DESIGN.md' }));
    await waitFor(() => expect(api.createDesignMd).toHaveBeenCalledOnce());
    expect(api.createDesignMd.mock.calls[0][0]).toBe('/code/new');
    expect(api.createDesignMd.mock.calls[0][1]).toContain('name: "Acme"');
    expect(await screen.findByRole('button', { name: 'Create project' })).toBeTruthy();
  });

  test('a starter that cannot be downloaded writes nothing and can be retried or replaced by scratch', async () => {
    vi.mocked(open).mockResolvedValue('/code/new');
    api.readProject.mockResolvedValue(folderState({ hasDesign: false, files: [] }));
    api.listStarters.mockResolvedValue([
      {
        id: 'airbnb',
        name: 'airbnb',
        label: 'Inspired by Airbnb',
        source: 'VoltAgent awesome-design-md',
        license: 'MIT',
      },
    ]);
    api.useStarter.mockRejectedValueOnce('offline').mockResolvedValueOnce();
    await startNew();
    await userEvent.click(await screen.findByRole('button', { name: 'Use a starter' }));
    expect(await screen.findByText('Inspired by Airbnb')).toBeTruthy();
    expect(screen.getByText(/MIT/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Use' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start from scratch' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('button', { name: 'Create project' })).toBeTruthy();
    expect(api.useStarter).toHaveBeenCalledWith('/code/new', 'airbnb', '');
  });

  test('selecting two pages while creating saves both links', async () => {
    vi.mocked(open).mockResolvedValue('/code/acme-web');
    api.saveProject.mockResolvedValue({
      outcomes: [],
      links: [linkState(HOME), linkState(CHECKOUT)],
      manifestDigest: 'sha256:9',
    });
    await startNew();
    await userEvent.click(await screen.findByRole('checkbox', { name: /Home/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Checkout/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Create project' }));
    await waitFor(() => expect(api.saveProject).toHaveBeenCalledOnce());
    expect(api.saveProject.mock.calls[0][1].map((link) => link.runName)).toEqual(['home', 'checkout']);
    expect(disk.get('projects').projects[0].saved.links).toHaveLength(2);
  });
});

describe('project view', () => {
  async function openProject(path = '/code/acme-web') {
    session.projectPath = path;
    render(Projects);
  }

  test('shows files and findings as text, never as markup', async () => {
    addProjectToDisk('/code/acme-web');
    api.readProject.mockResolvedValue(folderState({ files: ['DESIGN.md', 'UX-STEERING.md'] }));
    api.lintDesign.mockResolvedValue(
      findings([{ severity: 'warning', path: 'components.<b>x</b>', message: 'contrast ratio 3.52:1' }]),
    );
    await openProject();
    expect(await screen.findByText('UX-STEERING.md')).toBeTruthy();
    expect(await screen.findByText('0 errors, 1 warnings, 0 notes')).toBeTruthy();
    expect(screen.getByText('components.<b>x</b>')).toBeTruthy();
    expect(screen.getByText(/3\.52:1/)).toBeTruthy();
    expect(document.querySelector('.lint b')).toBeNull();
  });

  test('says DESIGN.md is missing, and shows the Node message while the project still works', async () => {
    addProjectToDisk('/code/acme-web');
    api.lintDesign.mockResolvedValue({ kind: 'missing' });
    await openProject();
    expect(await screen.findByText('DESIGN.md is missing.')).toBeTruthy();

    api.lintDesign.mockResolvedValue({ kind: 'nodeRequired', message: 'Node 22.9 or later is required.' });
    await userEvent.click(screen.getByRole('button', { name: 'Run audit' }));
    expect(await screen.findByText('Node 22.9 or later is required.')).toBeTruthy();
    expect(screen.getByText('DESIGN.md')).toBeTruthy();
  });

  test('checks again when the window regains focus, debounced', async () => {
    addProjectToDisk('/code/acme-web');
    await openProject();
    await screen.findByText('0 errors, 0 warnings, 0 notes');
    await waitFor(() => expect(focus).toBeTypeOf('function'));
    api.lintDesign.mockClear();
    api.lintDesign.mockResolvedValue(findings([], { errors: 1, warnings: 0, infos: 0 }));
    focus({ payload: true });
    focus({ payload: true });
    await waitFor(() => expect(api.lintDesign).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(await screen.findByText('1 errors, 0 warnings, 0 notes')).toBeTruthy();
  });

  test('shows a missing folder with its last known links and Save As and removal', async () => {
    addProjectToDisk('/code/gone', { draft: [HOME] });
    api.readProject.mockResolvedValue(folderState({ missing: true, files: [], hasDesign: false }));
    await openProject('/code/gone');
    expect(await screen.findByText(/folder was not found/)).toBeTruthy();
    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save As…' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove from list' })).toBeTruthy();
  });

  test('linking a page makes the project unsaved and survives a reload; Save clears it', async () => {
    addProjectToDisk('/code/acme-web');
    api.saveProject.mockResolvedValue({
      outcomes: [{ ...HOME, status: 'copied' }],
      links: [linkState(HOME)],
      manifestDigest: 'sha256:2',
    });
    await openProject();
    await userEvent.click(await screen.findByRole('button', { name: 'Add critique' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: /Home/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Link selected' }));
    expect(await screen.findByText('Unsaved changes')).toBeTruthy();
    expect(disk.get('projects').projects[0].draft).toHaveLength(1);
    expect(api.saveProject).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Home: copied')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
  });

  test('already linked pages show as linked and cannot be added twice', async () => {
    addProjectToDisk('/code/acme-web', { draft: [HOME] });
    api.readProject.mockResolvedValue(folderState({ links: [linkState(HOME)], manifestDigest: 'sha256:1' }));
    await openProject();
    await userEvent.click(await screen.findByRole('button', { name: 'Add critique' }));
    const checkbox = await screen.findByRole('checkbox', { name: /Home/ });
    expect(checkbox.disabled).toBe(true);
    expect(checkbox.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Home', { selector: '.title' }).classList.contains('font-bold')).toBe(true);
  });

  test('unlinking removes only the link', async () => {
    addProjectToDisk('/code/acme-web', { draft: [HOME] });
    api.readProject.mockResolvedValue(folderState({ links: [linkState(HOME)], manifestDigest: 'sha256:1' }));
    await openProject();
    await userEvent.click(await screen.findByRole('button', { name: 'Unlink Home' }));
    expect(await screen.findByText('No critiques are linked yet.')).toBeTruthy();
    expect(api.saveProject).not.toHaveBeenCalled();
    expect(api.replaceCopy).not.toHaveBeenCalled();
  });

  test('a changed copy offers Replace with latest and only replaces after confirming', async () => {
    addProjectToDisk('/code/acme-web', { draft: [HOME] });
    api.readProject.mockResolvedValue(
      folderState({ links: [linkState(HOME, { unchanged: false, newerRun: true })], manifestDigest: 'sha256:1' }),
    );
    api.replaceCopy.mockResolvedValue({ ...HOME, status: 'replaced' });
    await openProject();
    await userEvent.click(await screen.findByRole('button', { name: 'Replace Home with latest' }));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Replace copy?' })).getByRole('button', { name: 'Cancel' }),
    );
    expect(api.replaceCopy).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Replace Home with latest' }));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Replace copy?' })).getByRole('button', { name: 'Replace' }),
    );
    await waitFor(() => expect(api.replaceCopy).toHaveBeenCalledOnce());
  });

  test('Sync uses the recorded page when no local run exists and is unavailable during a run', async () => {
    addProjectToDisk('/code/acme-web', { draft: [HOME] });
    api.readProject.mockResolvedValue(folderState({ links: [linkState(HOME, { hasRun: false })] }));
    api.listPages.mockResolvedValue([]);
    let fail;
    api.startRun.mockReturnValue(new Promise((_, reject) => (fail = reject)));
    disk.set('token', 'figd_secret');
    await openProject();
    const pull = await screen.findByRole('button', { name: 'Sync' });
    expect(pull.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
    expect(pull.disabled).toBe(false);
    await userEvent.click(pull);
    await waitFor(() => expect(api.startRun).toHaveBeenCalled());
    expect(api.startRun.mock.calls[0][0]).toMatchObject({ pageUrl: HOME.pageUrl, runName: 'home', replaceRunId: null });
    expect(session.screen).toBe('critique');
    expect(screen.getByRole('button', { name: 'Sync' }).disabled).toBe(true);
    fail('fetch failed');
    await waitFor(() => expect(session.running).toBe(false));
  });

  test('Sync checks the selected linked page, prompts in the project, and updates copies only after Replace', async () => {
    addProjectToDisk('/code/acme-web', { draft: [HOME, CHECKOUT] });
    api.readProject.mockResolvedValue(folderState({ links: [linkState(HOME), linkState(CHECKOUT)] }));
    const target = 'checkout-design-critique';
    api.readOutbox.mockResolvedValue({ revision: 2, actions: [{ status: 'pending' }, { status: 'uncertain' }] });
    api.readRun.mockResolvedValue({ id: target, source: CHECKOUT });
    api.startRun.mockImplementation(async () => {
      api.readOutbox.mockResolvedValue({ revision: 0, actions: [] });
      return { kind: 'completed', runId: target };
    });
    api.updateLinkedProjects.mockResolvedValue([{ path: '/code/acme-web', status: 'updated' }]);
    disk.set('token', 'figd_secret');
    await openProject();
    const row = (await screen.findByText('Checkout')).closest('li');
    const sync = within(row).getByRole('button', { name: 'Sync' });
    await userEvent.click(sync);
    const dialog = await screen.findByRole('dialog', { name: 'Replace critique?' });
    expect(dialog.textContent).toContain('2 unsent updates.');
    expect(dialog.textContent).not.toContain('sent history');
    expect(api.readOutbox).toHaveBeenCalledWith(target);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(session.screen).toBe('projects');
    expect(api.startRun).not.toHaveBeenCalled();
    expect(api.updateLinkedProjects).not.toHaveBeenCalled();
    await userEvent.click(sync);
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Replace' }));
    await waitFor(() => expect(api.updateLinkedProjects).toHaveBeenCalledWith(target, ['/code/acme-web']));
    expect(api.startRun.mock.calls[0][0].replaceRunId).toBe(target);
    expect(session.screen).toBe('critique');
    expect(session.run.id).toBe(target);
  });

  test('an unreadable target outbox explains the failure on the project without creating a run', async () => {
    addProjectToDisk('/code/acme-web', { draft: [HOME] });
    api.readOutbox.mockRejectedValue('outbox unreadable');
    await openProject();
    await userEvent.click(await screen.findByRole('button', { name: 'Sync' }));
    expect((await screen.findByRole('alert')).textContent).toContain('outbox unreadable');
    expect(api.startRun).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(session.screen).toBe('projects');
  });

  test('Save shows an unreadable manifest and does not claim success', async () => {
    addProjectToDisk('/code/acme-web');
    api.readProject.mockResolvedValue(folderState({ manifestError: 'design-steering.json cannot be read.' }));
    api.saveProject.mockRejectedValue('design-steering.json cannot be read.');
    await openProject();
    expect((await screen.findAllByText(/cannot be read/)).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(1));
    expect(disk.get('projects').projects[0].saved.manifestDigest).toBe('sha256:1');
  });

  test('a manifest changed outside the app is adopted when there are no unsaved changes', async () => {
    addProjectToDisk('/code/acme-web');
    api.readProject.mockResolvedValue(folderState({ links: [linkState(HOME)], manifestDigest: 'sha256:2' }));
    await openProject();
    expect(await screen.findByText('Up to date')).toBeTruthy();
    expect(disk.get('projects').projects[0].saved.links).toHaveLength(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('a manifest changed outside the app asks first when there are unsaved changes', async () => {
    addProjectToDisk('/code/acme-web', { draft: [CHECKOUT], saved: { links: [], manifestDigest: 'sha256:1' } });
    api.readProject.mockResolvedValue(folderState({ links: [linkState(HOME)], manifestDigest: 'sha256:2' }));
    await openProject();
    expect(await screen.findByRole('dialog', { name: 'Project file changed' })).toBeTruthy();
    expect(disk.get('projects').projects[0].draft[0].runName).toBe('checkout');

    const escape = new Event('cancel', { cancelable: true });
    screen.getByRole('dialog', { name: 'Project file changed' }).dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Project file changed' }).open).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: "Use the folder's links" }));
    await waitFor(() => expect(disk.get('projects').projects[0].draft[0].runName).toBe('home'));
  });
});

describe('Save As', () => {
  async function openProject() {
    addProjectToDisk('/code/old', { draft: [HOME] });
    api.readProject.mockResolvedValue(folderState({ links: [linkState(HOME)], manifestDigest: 'sha256:1' }));
    session.projectPath = '/code/old';
    render(Projects);
    await userEvent.click(await screen.findByRole('button', { name: 'Save As…' }));
  }
  const saved = { outcomes: [], conflicts: [], links: [linkState(HOME)], manifestDigest: 'sha256:7' };

  test('an empty folder is written and the project switches to it', async () => {
    vi.mocked(open).mockResolvedValue('/code/new');
    api.saveProjectAs.mockResolvedValue(saved);
    await openProject();
    await waitFor(() => expect(session.projectPath).toBe('/code/new'));
    expect(api.saveProjectAs.mock.calls.map((call) => call[3])).toEqual(['check', 'keep']);
    expect(disk.get('projects').projects.map((project) => project.path)).toEqual(['/code/new']);
  });

  test('existing files ask once; Keep saves with keep and Cancel writes nothing', async () => {
    vi.mocked(open).mockResolvedValue('/code/new');
    api.saveProjectAs.mockResolvedValueOnce({ ...saved, conflicts: ['DESIGN.md'] }).mockResolvedValue(saved);
    await openProject();
    const question = await screen.findByRole('dialog', { name: 'Files already in the folder' });
    await userEvent.click(within(question).getByRole('button', { name: 'Cancel' }));
    expect(api.saveProjectAs).toHaveBeenCalledTimes(1);
    expect(session.projectPath).toBe('/code/old');

    api.saveProjectAs.mockResolvedValueOnce({ ...saved, conflicts: ['DESIGN.md'] });
    await userEvent.click(screen.getByRole('button', { name: 'Save As…' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Keep the files already there' }),
    );
    await waitFor(() => expect(session.projectPath).toBe('/code/new'));
    expect(api.saveProjectAs.mock.calls.at(-1)[3]).toBe('keep');
  });

  test('a cancelled chooser does nothing', async () => {
    vi.mocked(open).mockResolvedValue(null);
    await openProject();
    expect(api.saveProjectAs).not.toHaveBeenCalled();
    expect(session.projectPath).toBe('/code/old');
  });
});
