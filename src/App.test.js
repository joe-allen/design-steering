import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import App from './App.svelte';
import { disk } from './test/fake-store.js';
import { listRuns, readProject, readRun } from './lib/api.js';
import { session } from './lib/session.svelte.js';
import { applyLanguage } from './lib/locale.svelte.js';

vi.mock('@tauri-apps/plugin-store', async () => import('./test/fake-store.js'));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));
vi.mock('./lib/api.js', () => ({
  detectNode: vi.fn(),
  startRun: vi.fn(),
  listRuns: vi.fn().mockResolvedValue([]),
  readRun: vi.fn(),
  readThreads: vi.fn(),
  readOutbox: vi.fn(),
  queueReply: vi.fn(),
  queueDone: vi.fn(),
  editReply: vi.fn(),
  discardAction: vi.fn(),
  retryUncertain: vi.fn(),
  pushRun: vi.fn(),
  copyRun: vi.fn(),
  listPages: vi.fn(),
  readProject: vi.fn(),
}));

const navItem = (name) => screen.getByRole('button', { name });
const run = (id, name, modifiedMs) => ({ id, name, modifiedMs, partial: false });
const project = (path, usedMs) => ({ path, draft: [], saved: null, usedMs });

function seed({ runs = [], projects = [] } = {}) {
  vi.mocked(listRuns).mockResolvedValue(runs);
  disk.set('projects', { version: 1, projects });
}

beforeEach(() => {
  disk.clear();
  Object.assign(session, {
    screen: 'critique',
    run: null,
    newPage: false,
    projectPath: null,
    creatingProject: false,
    recentRuns: [],
    recentProjects: [],
  });
  seed();
});

afterEach(() => applyLanguage('en'));

describe('navigation shell', () => {
  test('on launch shows the Critique form and marks nothing active', async () => {
    render(App);
    expect(screen.getByRole('button', { name: 'Get critique' })).toBeTruthy();
    expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(0);
  });

  test('lists the four newest runs and the most recently used projects, newest first', async () => {
    seed({
      runs: [1, 2, 3, 4, 5, 6].map((n) => run(`r${n}`, `Run ${n}`, n)),
      projects: [project('/p/alpha', 1), project('/p/beta', 3), project('/p/gamma', 2)],
    });
    render(App);
    const critiques = within(screen.getByRole('region', { name: 'Critiques' }));
    await critiques.findByText('Run 6');
    expect(critiques.getAllByRole('listitem').map((item) => item.textContent.trim())).toEqual([
      'Run 6',
      'Run 5',
      'Run 4',
      'Run 3',
    ]);
    const projects = within(screen.getByRole('region', { name: 'Projects' }));
    expect(projects.getAllByRole('listitem').map((item) => item.textContent.trim())).toEqual([
      'beta',
      'gamma',
      'alpha',
    ]);
  });

  test('an empty group still shows its heading and [+]', () => {
    render(App);
    const critiques = within(screen.getByRole('region', { name: 'Critiques' }));
    expect(critiques.getByRole('button', { name: 'Critiques' })).toBeTruthy();
    expect(critiques.getByRole('button', { name: 'New critique' })).toBeTruthy();
    expect(critiques.queryAllByRole('listitem')).toHaveLength(0);
  });

  test('headings open the list screens and the gear opens Settings, each marked active', async () => {
    render(App);
    await userEvent.click(navItem('Critiques'));
    expect(screen.getByRole('heading', { name: 'Critiques' })).toBeTruthy();
    expect(navItem('Critiques').getAttribute('aria-current')).toBe('page');

    await userEvent.click(navItem('Projects'));
    expect(screen.getByRole('heading', { name: 'Projects' })).toBeTruthy();
    expect(navItem('Projects').getAttribute('aria-current')).toBe('page');
    expect(navItem('Critiques').getAttribute('aria-current')).toBeNull();

    await userEvent.click(navItem('Settings'));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(navItem('Settings').getAttribute('aria-current')).toBe('page');
  });

  test('selecting a critique opens that run and marks it active; removing it clears the marker', async () => {
    seed({ runs: [run('a', 'Alpha', 2), run('b', 'Beta', 1)] });
    vi.mocked(readRun).mockResolvedValue({
      id: 'a',
      dir: '/runs/a',
      markdown: '# Design critique',
      source: null,
      partial: false,
      partialReport: null,
    });
    render(App);
    await userEvent.click(await screen.findByRole('button', { name: 'Alpha' }));
    await waitFor(() => expect(navItem('Alpha').getAttribute('aria-current')).toBe('page'));
    expect(navItem('Beta').getAttribute('aria-current')).toBeNull();

    session.run = null;
    await waitFor(() => expect(navItem('Alpha').getAttribute('aria-current')).toBeNull());
  });

  test('[+] on Critiques shows the form and [+] on Projects opens the New project flow', async () => {
    render(App);
    await userEvent.click(navItem('Settings'));
    await userEvent.click(navItem('New critique'));
    expect(await screen.findByRole('button', { name: 'Get critique' })).toBeTruthy();

    await userEvent.click(navItem('New project'));
    expect(session.screen).toBe('projects');
    expect(session.creatingProject).toBe(true);
  });

  test('selecting a project opens it and marks it active', async () => {
    seed({ projects: [project('/p/alpha', 1)] });
    vi.mocked(readProject).mockResolvedValue({ links: [], manifestDigest: null, designMd: null });
    render(App);
    await userEvent.click(await screen.findByRole('button', { name: 'alpha' }));
    expect(session.screen).toBe('projects');
    expect(session.projectPath).toBe('/p/alpha');
    expect(navItem('alpha').getAttribute('aria-current')).toBe('page');
    expect(navItem('Projects').getAttribute('aria-current')).toBeNull();
  });

  test('nothing moves while a partial export awaits a decision', async () => {
    session.pendingCandidate = {
      candidateId: 'c',
      summary: { confirmedThreads: 1, unreadable: [], unexamined: [] },
    };
    render(App);
    await userEvent.click(navItem('Critiques'));
    await userEvent.click(navItem('New project'));
    expect(session.screen).toBe('critique');
    expect(session.creatingProject).toBe(false);
    session.pendingCandidate = null;
  });
});

describe('interface language in the shell', () => {
  test('choosing Español translates navigation without remounting Settings or renaming user content', async () => {
    seed({ runs: [run('r1', 'Página de inicio — home', 1)], projects: [project('/p/Checkout 結帳', 1)] });
    render(App);
    await userEvent.click(navItem('Settings'));
    const nodePath = await screen.findByLabelText(/Node path/);
    await userEvent.type(nodePath, '/opt/node');

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Interface language' }), 'es');

    await screen.findByRole('heading', { name: 'Configuración' });
    expect(navItem('Configuración').getAttribute('aria-current')).toBe('page');
    expect(
      within(screen.getByRole('region', { name: 'Proyectos' })).getByRole('button', { name: 'Nuevo proyecto' }),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Críticas' })).getByRole('button', { name: 'Nueva crítica' }),
    ).toBeTruthy();
    expect(navItem('Checkout 結帳')).toBeTruthy();
    expect(navItem('Página de inicio — home')).toBeTruthy();
    expect(document.querySelector('.brand-name').textContent).toBe('DesignSteering');
    expect(screen.getByLabelText(/Ruta de Node/)).toBe(nodePath);
    expect(nodePath.value).toBe('/opt/node');
    expect(session.screen).toBe('settings');

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Idioma de la interfaz' }), 'en');
    await screen.findByRole('heading', { name: 'Settings' });
    expect(navItem('Projects')).toBeTruthy();
    expect(nodePath.value).toBe('/opt/node');
  });
});
