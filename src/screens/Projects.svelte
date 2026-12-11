<script>
  import { Button } from '$lib/components';
  import NewProject from '../components/NewProject.svelte';
  import ProjectView from '../components/ProjectView.svelte';
  import { filterProjects, listProjects, projectName, removeProject } from '../lib/projects.js';
  import { refreshNavigation, session, showProject } from '../lib/session.svelte.js';

  let projects = $state([]);
  let query = $state('');
  const visible = $derived(filterProjects(projects, query));
  let loaded = $state(false);
  let error = $state(null);
  let confirming = $state(null);

  async function load() {
    try {
      projects = await listProjects();
      error = null;
    } catch (reason) {
      error = `Could not read the projects list: ${reason}`;
    }
    loaded = true;
  }
  // Reload whenever the list is shown again, including from the sidebar.
  $effect(() => {
    if (!session.projectPath && !session.creatingProject) load();
  });

  function backToList() {
    session.creatingProject = false;
    session.projectPath = null;
    refreshNavigation();
  }

  async function confirmRemoval() {
    const target = confirming;
    confirming = null;
    try {
      await removeProject(target.path);
    } catch (reason) {
      error = `Could not remove the project: ${reason}`;
    }
    refreshNavigation();
    await load();
  }
</script>

<section class="screen">
  <div class="scroll">
    {#if session.creatingProject}
      <NewProject onopen={showProject} oncancel={backToList} />
    {:else if session.projectPath}
      {#key session.projectPath}
        <ProjectView path={session.projectPath} onmoved={(to) => showProject(to)} onremoved={backToList} />
      {/key}
    {:else}
      <h1>Projects</h1>

      {#if error}<p class="note error" role="alert">{error}</p>{/if}

      {#if confirming}
        <div class="confirm" role="alertdialog" aria-label="Confirm removal">
          <p>
            Remove “{projectName(confirming.path)}” from the list? Its folder and files are not changed.
          </p>
          <div class="confirm__actions">
            <Button variant="destructive" size="sm" onclick={confirmRemoval}>Remove</Button>
            <Button variant="ghost" size="sm" onclick={() => (confirming = null)}>Cancel</Button>
          </div>
        </div>
      {/if}

      {#if loaded && projects.length === 0}
        <p class="note">No projects yet.</p>
      {:else if loaded}
        <div class="tools">
          <input
            type="search"
            autocapitalize="none"
            autocorrect="off"
            autocomplete="off"
            spellcheck="false"
            aria-label="Search"
            placeholder="Search"
            bind:value={query}
          />
        </div>
        {#if visible.length === 0}
          <p class="note">No projects match “{query.trim()}”.</p>
        {:else}
          <ul>
            {#each visible as project (project.path)}
              <li>
                <Button
                  variant="secondary"
                  class="h-auto flex-1 flex-col items-start justify-start gap-1 p-3 text-start font-normal break-all whitespace-normal"
                  onclick={() => showProject(project.path)}
                >
                  <strong>{projectName(project.path)}</strong>
                  <span class="muted">{project.path}</span>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  class="h-auto"
                  aria-label={`Remove ${projectName(project.path)} from the list`}
                  onclick={() => (confirming = project)}
                >
                  Remove
                </Button>
              </li>
            {/each}
          </ul>
        {/if}
      {/if}
      <!-- - [ ] we should move this near to the "<h1>Projects</h1> title" -->
      <!-- <div class="actions">
        <button type="button" class="action" onclick={() => (session.creatingProject = true)}>New project</button>
      </div> -->
    {/if}
  </div>
</section>

<style>
  .tools {
    display: flex;
    max-inline-size: 560px;
    margin-block-end: 24px;
  }

  input[type='search'] {
    box-sizing: border-box;
    flex: 1;
    padding-block: 0;
    padding-inline: 12px;
    border: 0;
    border-radius: var(--radius);
    background: var(--card);
    font: inherit;
    font-size: 14px;
    block-size: 40px;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-inline-size: 560px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    gap: 8px;
  }

  .confirm {
    max-inline-size: 560px;
    margin-block-end: 24px;
    padding-block: 12px;
    padding-inline: 16px;
    border-radius: var(--radius);
    background: var(--card);
  }

  .confirm p {
    margin-block: 0 12px;
    font-size: 14px;
  }

  .confirm__actions {
    display: flex;
    gap: 8px;
  }

  .note {
    font-size: 14px;
    color: var(--muted-foreground);
  }

  .note.error {
    color: var(--danger);
  }
</style>
