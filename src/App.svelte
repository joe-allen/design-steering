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
  } from './lib/session.svelte.js';
  import { projectName } from './lib/projects.js';
  import logo from '../ui-design/logo.svg';

  const onProjects = $derived(session.screen === 'projects');
  const projectsHeadingActive = $derived(onProjects && !session.projectPath && !session.creatingProject);
  const runActive = (run) => session.screen === 'critique' && !session.newPage && session.run?.id === run.id;

  initSession();
</script>

<div class="layout">
  <aside class="sidebar">
    <div class="brand">
      <img class="logo" src={logo} alt="" width="92" height="92" />
      <!-- @wc-ignore -->
      <span class="brand-name font-sans">Design<br />Steering</span>
    </div>
    <nav>
      <section class="group" aria-label="Projects">
        <div class="group-head">
          <button
            type="button"
            class={['heading', 'e-nav__item--link', { active: projectsHeadingActive }]}
            aria-current={projectsHeadingActive ? 'page' : undefined}
            onclick={() => goToList('projects')}
          >
            Projects
          </button>
          <button type="button" class="add e-nav__item--link" aria-label="New project" onclick={newProject}> + </button>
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
          <button
            type="button"
            class={['heading', 'e-nav__item--link', { active: session.screen === 'critiques' }]}
            aria-current={session.screen === 'critiques' ? 'page' : undefined}
            onclick={() => navigateTo('critiques')}
          >
            Critiques
          </button>
          <button type="button" class="add e-nav__item--link" aria-label="New critique" onclick={newCritique}>
            +
          </button>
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
    <button
      type="button"
      class={['gear', { active: session.screen === 'settings' }]}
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
        stroke="#fff"
        stroke-width="1"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="lucide lucide-settings preview-icon"
      >
        <path
          d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"
        ></path><circle cx="12" cy="12" r="3"></circle>
      </svg>
    </button>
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
    gap: 24px;
    block-size: 100vh;
    padding: 24px;
    box-sizing: border-box;
  }

  .sidebar {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 4px;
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

  .heading,
  .add {
    border: 0;
    background: transparent;
    color: var(--foreground);
    font: inherit;
    cursor: pointer;
  }

  .heading {
    padding: 8px 12px;
    font-size: 14px;
    font-weight: 700;
    /* letter-spacing: 0.08em; */
    text-transform: uppercase;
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

  .add {
    padding: 4px 10px;
    font-size: 18px;
    font-weight: 600;
  }

  .gear {
    margin-block-start: 1rem;
    align-self: flex-start;
    padding: 8px;
    aspect-ratio: 1 / 1;
    line-height: 0;
    background: none !important;
    border: none !important;
    border-radius: var(--radius);

    &::after {
      box-shadow: none;
    }

    & path,
    & circle {
      fill: none;
      stroke: var(--foreground);
      stroke-width: 1.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  }

  .active {
    background: var(--muted) !important;
  }

  .panel {
    position: relative;
    min-block-size: 0;
    overflow: hidden;
    border-radius: calc(var(--radius) * 4);
    background: var(--muted);
  }
</style>
