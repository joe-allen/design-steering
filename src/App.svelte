<script>
  import './app.css';
  import CritiqueScreen from './screens/CritiqueScreen.svelte';
  import Projects from './screens/Projects.svelte';
  import Critiques from './screens/Critiques.svelte';
  import Settings from './screens/Settings.svelte';
  import {
    goToList,
    initSession,
    navigateTo,
    newCritique,
    newProject,
    openProjectFromSidebar,
    openRunFromSidebar,
    session,
  } from '$lib/session.svelte.js';
  import { projectName } from '$lib/projects.js';
  import { Button } from '$lib/components';
  import { Plus } from '$lib/icons';
  import logo from '../ui-design/logo.svg';

  const onProjects = $derived(session.screen === 'projects');
  const projectsHeadingActive = $derived(onProjects && !session.projectPath && !session.creatingProject);
  const runActive = (run) => session.screen === 'critique' && !session.formOpen && session.run?.id === run.id;

  initSession();
</script>

<div class="layout">
  <aside class="sidebar">
    <div class="brand">
      <div class="titlebar" data-tauri-drag-region></div>
      <!-- <div class="titlebar" data-tauri-drag-region>
          <div class="titlebar-left" data-tauri-drag-region>
            <Button
              variant="ghost"
              size="icon"
              class="self-start aria-[current=page]:bg-secondary"
              aria-label="Settings"
              aria-current={session.screen === 'settings' ? 'page' : undefined}
              onclick={() => navigateTo('settings')}
            >
              <PanelLeft class="text-foreground" strokeWidth={2} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              class="self-start aria-[current=page]:bg-secondary"
              aria-label="Settings"
              aria-current={session.screen === 'settings' ? 'page' : undefined}
              onclick={() => navigateTo('settings')}
            >
              <Cog class="text-foreground" strokeWidth={1.5} />
            </Button>
          </div>
        </div> -->
      <img class="logo" src={logo} alt="" width="92" height="92" />
      <!-- @wc-ignore -->
      <span class="brand-name font-sans">Design<br />Steering</span>
    </div>
    <nav>
      <section class="group" aria-label="Projects">
        <div class="group-head">
          <Button
            variant="ghost"
            class="font-bold uppercase"
            aria-current={projectsHeadingActive ? 'page' : undefined}
            onclick={() => goToList('projects')}
          >
            Projects
          </Button>
          <Button variant="ghost" size="icon" aria-label="New project" onclick={newProject}>
            <Plus class="text-foreground" strokeWidth={2} />
          </Button>
        </div>
        <ul class="e-nav__list">
          {#each session.recentProjects as project (project.path)}
            {@const active = onProjects && session.projectPath === project.path}
            <li>
              <button
                type="button"
                class={['e-nav__item', 'e-nav__item--link', { active }]}
                aria-current={active ? 'page' : undefined}
                title={project.path}
                onclick={() => openProjectFromSidebar(project.path)}
              >
                {projectName(project.path)}
              </button>
            </li>
          {/each}
        </ul>
      </section>

      <section class="group" aria-label="Critiques">
        <div class="group-head">
          <Button
            variant="ghost"
            class="font-bold uppercase aria-[current=page]:bg-secondary"
            aria-current={session.screen === 'critiques' ? 'page' : undefined}
            onclick={() => navigateTo('critiques')}
          >
            Critiques
          </Button>
          <Button variant="ghost" size="icon" aria-label="New critique" onclick={newCritique}>
            <Plus class="text-foreground" strokeWidth={2} />
          </Button>
        </div>
        <ul class="e-nav__list">
          {#each session.recentRuns as run (run.id)}
            <li>
              <button
                type="button"
                class={['e-nav__item', 'e-nav__item--link', { active: runActive(run) }]}
                aria-current={runActive(run) ? 'page' : undefined}
                title={run.name}
                onclick={() => openRunFromSidebar(run.id)}
              >
                {run.name}
              </button>
            </li>
          {/each}
        </ul>
      </section>
    </nav>
    <Button
      variant="ghost"
      size="icon"
      class="mt-4 self-start aria-[current=page]:bg-secondary"
      aria-label="Settings"
      aria-current={session.screen === 'settings' ? 'page' : undefined}
      onclick={() => navigateTo('settings')}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="lucide lucide-settings preview-icon"
      >
        <path
          d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"
        ></path><circle cx="12" cy="12" r="3"></circle>
      </svg>
    </Button>
  </aside>

  <main class="panel">
    {#if session.screen === 'critique'}
      <CritiqueScreen />
    {:else if session.screen === 'projects'}
      <Projects />
    {:else if session.screen === 'critiques'}
      <Critiques />
    {:else}
      <Settings />
    {/if}
  </main>
</div>

<style>
  .layout {
    display: grid;
    grid-template-columns: 224px 1fr;
    gap: 24px 12px;
    block-size: 100vh;
    padding: 24px 24px;
    box-sizing: border-box;
    overflow: hidden;
  }

  .sidebar {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow-y: auto;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-block-start: 24px;
    margin-block-end: 2rem;
  }

  .brand-name {
    font-size: 16px;
    line-height: 1.3;
  }

  nav {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    min-block-size: 0;
    overflow-y: auto;
    margin-block-start: auto;
    scrollbar-width: thin;
    scrollbar-gutter: stable;
    scrollbar-color: var(--muted-foreground) var(--muted);
  }

  .group-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  ul.e-nav__list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    margin-block: 0.2rem;
  }

  .e-nav__item {
    display: block;
    border-radius: var(--radius);
    inline-size: 100%;
    padding: 8px 12px;
    font-size: 14px;
    text-align: start;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--muted-foreground);
  }

  .active {
    background: var(--muted) !important;
  }

  .panel {
    position: relative;
    min-block-size: 0;
    max-block-size: 100vh;
    overflow: hidden;
    border-radius: calc(var(--radius) * 4);
    background: var(--muted);
  }

  .titlebar {
    content: '';
    position: absolute;
    width: 100vw;
    inset-block-start: 0;
    inset-inline-start: 0;
    height: 32px;
    display: flex;
    user-select: none;
    -webkit-user-select: none;
  }

  /* .titlebar {
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-left: 112px;
    padding-right: 24px;
    user-select: none;
    -webkit-user-select: none;
  }
  .titlebar-left {
    display: flex;
    gap: 8px;
    align-items: center;
  } */
</style>
