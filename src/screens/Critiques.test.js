import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { disk } from '../test/fake-store.js';

vi.mock('@tauri-apps/plugin-store', async () => import('../test/fake-store.js'));
vi.mock('$lib/api.js', () => ({
  detectNode: vi.fn(),
  startRun: vi.fn(),
  listRuns: vi.fn(),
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
  deleteRun: vi.fn(),
  deleteAllRuns: vi.fn(),
}));

const { deleteAllRuns, deleteRun, listRuns, readRun } = await import('$lib/api.js');
const { session } = await import('$lib/session.svelte.js');
const { default: History } = await import('./Critiques.svelte');

const at = (iso) => new Date(iso).getTime();
const RUNS = [
  { id: 'checkout-design-critique', name: 'checkout', modifiedMs: at('2026-11-10T12:00:00'), partial: false },
  { id: 'home-design-critique', name: 'home', modifiedMs: at('2026-11-01T12:00:00'), partial: false },
  { id: 'Home-design-critique-1', name: 'Home', modifiedMs: at('2026-10-01T12:00:00'), partial: true },
];

// Plays the backend: listRuns returns what is left after deletions.
let onDisk;
beforeEach(() => {
  onDisk = [...RUNS];
  disk.clear();
  for (const fn of [listRuns, readRun, deleteRun, deleteAllRuns]) vi.mocked(fn).mockReset();
  vi.mocked(listRuns).mockImplementation(async () => [...onDisk]);
  vi.mocked(deleteRun).mockImplementation(async (id) => void (onDisk = onDisk.filter((run) => run.id !== id)));
  vi.mocked(deleteAllRuns).mockImplementation(async () => void (onDisk = []));
  Object.assign(session, {
    screen: 'critiques',
    run: null,
    formOpen: false,
    draft: { pageUrl: '', runName: '' },
    running: false,
    step: null,
    log: [],
    error: null,
    errorNeedsSettings: false,
    urlError: null,
    notice: null,
    threadInfo: null,
    outbox: null,
    actionsError: null,
    actionsLoading: false,
    queueBusy: false,
    review: null,
    pendingCandidate: null,
  });
});

const entries = () =>
  [...screen.getByRole('list').querySelectorAll('li > button:first-child')].map((button) =>
    button.textContent.replace('Partial export', '').replace(/\s+/g, ' ').trim(),
  );
const button = (name) => screen.getByRole('button', { name });

describe('Critiques screen', () => {
  test('lists runs in the order given, each labelled with date and name', async () => {
    render(History);
    await screen.findByRole('list');
    expect(entries()).toEqual(['checkout 2026-11-10', 'home 2026-11-01', 'Home 2026-10-01']);
  });

  test('labels partial runs in the Critiques list', async () => {
    render(History);
    await screen.findByText('Partial export');
    expect(screen.getByText('Partial export').closest('li').textContent).toContain('Home');
  });

  test('opening a partial Critiques entry restores its partial metadata', async () => {
    vi.mocked(readRun).mockResolvedValue({
      id: 'Home-design-critique-1',
      dir: '/d',
      markdown: '# Recovered critique\n\n## Partial export',
      partial: true,
      partialReport: { version: 1, confirmedThreads: 1, recoveryRequests: 2, unreadable: [], unexamined: [] },
    });
    render(History);

    await userEvent.click(await screen.findByRole('button', { name: /Home.*Partial export.*2026-10-01/ }));

    await waitFor(() => expect(session.screen).toBe('critique'));
    expect(session.run.partial).toBe(true);
    expect(session.run.markdown).toContain('## Partial export');
  });

  test('search filters on name and date, ignoring case, and reports no matches', async () => {
    onDisk = RUNS.slice(0, 2);
    render(History);
    const search = await screen.findByRole('searchbox', { name: 'Search' });

    await userEvent.type(search, 'CHECK');
    expect(entries()).toEqual(['checkout 2026-11-10']);

    await userEvent.clear(search);
    await userEvent.type(search, '2026-11-01');
    expect(entries()).toEqual(['home 2026-11-01']);

    await userEvent.clear(search);
    await userEvent.type(search, 'zzz');
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByText(/No critiques match/)).toBeTruthy();
  });

  test('shows a message when there are no runs yet', async () => {
    onDisk = [];
    render(History);
    expect(await screen.findByText('Click the plus icon to add critiques.')).toBeTruthy();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove all' })).toBeNull();
  });

  test('the toolbar + opens the New critique form on the Critique screen', async () => {
    render(History);
    await userEvent.click(await screen.findByRole('button', { name: 'New critique' }));
    await waitFor(() => expect(session.screen).toBe('critique'));
    expect(session.formOpen).toBe(true);
  });

  test('selecting an entry opens that run on the Critique screen', async () => {
    vi.mocked(readRun).mockResolvedValue({
      id: 'home-design-critique',
      dir: '/d',
      markdown: '# Design critique',
      source: null,
    });
    render(History);
    await userEvent.click(await screen.findByRole('button', { name: 'home 2026-11-01' }));
    await vi.waitFor(() => expect(session.screen).toBe('critique'));
    expect(readRun).toHaveBeenCalledWith('home-design-critique');
    expect(session.run.id).toBe('home-design-critique');
  });
});

describe('removing runs', () => {
  test('removing one run asks first, then deletes only that run', async () => {
    render(History);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove 2026-11-01 home' }));

    expect(screen.getByRole('dialog', { name: 'Remove run?' }).textContent).toContain('2026-11-01 home');
    expect(deleteRun).not.toHaveBeenCalled();

    await userEvent.click(button('Yes'));
    await waitFor(() => expect(entries()).toEqual(['checkout 2026-11-10', 'Home 2026-10-01']));
    expect(deleteRun).toHaveBeenCalledWith('home-design-critique');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('cancelling a confirmation deletes nothing', async () => {
    render(History);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove 2026-11-01 home' }));
    await userEvent.click(button('Cancel'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(deleteRun).not.toHaveBeenCalled();
    expect(entries()).toHaveLength(3);

    await userEvent.click(button('Remove all'));
    await userEvent.click(button('Cancel'));
    expect(deleteAllRuns).not.toHaveBeenCalled();
    expect(entries()).toHaveLength(3);
  });

  test('Remove all asks first, then deletes everything and shows the empty state', async () => {
    disk.set('pageUrl', 'https://figma.test/p');
    disk.set('token', 'figd_secret');
    render(History);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove all' }));
    expect(screen.getByRole('dialog', { name: 'Remove all runs?' }).textContent).toContain('all runs');
    expect(deleteAllRuns).not.toHaveBeenCalled();

    await userEvent.click(button('Yes'));

    await screen.findByText('Click the plus icon to add critiques.');
    expect(deleteAllRuns).toHaveBeenCalledTimes(1);
    expect(disk.has('pageUrl')).toBe(false);
    expect(disk.get('token')).toBe('figd_secret');
  });

  test('removing the displayed run clears it from Critique', async () => {
    session.run = { id: 'home-design-critique', dir: '/d', markdown: '# x', source: null };
    render(History);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove 2026-11-01 home' }));
    await userEvent.click(button('Yes'));
    await waitFor(() => expect(session.run).toBeNull());
  });

  test('a failed removal shows the error and keeps the run listed', async () => {
    vi.mocked(deleteRun).mockRejectedValue('Could not remove run "home-design-critique": denied');
    render(History);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove 2026-11-01 home' }));
    await userEvent.click(button('Yes'));

    expect((await screen.findByRole('alert')).textContent).toContain('home-design-critique');
    expect(entries()).toContain('home 2026-11-01');
  });

  test('a partial Remove all failure names the run left, keeps it listed and keeps the remembered page', async () => {
    disk.set('pageUrl', 'https://figma.test/p');
    vi.mocked(deleteAllRuns).mockImplementation(async () => {
      onDisk = onDisk.filter((run) => run.id === 'home-design-critique');
      throw 'Could not remove: home-design-critique';
    });
    render(History);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove all' }));
    await userEvent.click(button('Yes'));

    expect((await screen.findByRole('alert')).textContent).toContain('home-design-critique');
    await waitFor(() => expect(entries()).toEqual(['home 2026-11-01']));
    expect(disk.get('pageUrl')).toBe('https://figma.test/p');
  });

  test('removal is disabled while a run is in progress', async () => {
    session.running = true;
    render(History);
    await screen.findByRole('list');
    expect(button('Remove all').disabled).toBe(true);
    expect(button('Remove 2026-11-01 home').disabled).toBe(true);
  });
});
