<script>
  import { Button, ConfirmDialog, NewProject, ProjectView } from '$lib/components';
  import { filterProjects, listProjects, projectName, removeAllProjects, removeProject } from '$lib/projects.js';
  import { newProject, refreshNavigation, session, showProject } from '$lib/session.svelte.js';
  import { Trash, Plus } from '$lib/icons';

  let projects = $state([]);
  let query = $state('');
  const visible = $derived(filterProjects(projects, query));
  let loaded = $state(false);
  let error = $state(null);
  // What the user is being asked to confirm: { all: true } or a project.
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
      if (target.all) {
        await removeAllProjects();
        query = '';
      } else {
        await removeProject(target.path);
      }
    } catch (reason) {
      error = `Could not remove ${target.all ? 'the projects' : 'the project'}: ${reason}`;
    }
    refreshNavigation();
    await load();
  }
</script>

<section class="screen">
  {#if !session.creatingProject && session.projectPath}
    <!-- ProjectView brings its own toolbar and .scroll, like CritiqueScreen. -->
    {#key session.projectPath}
      <ProjectView path={session.projectPath} onmoved={(to) => showProject(to)} onremoved={backToList} />
    {/key}
  {:else}
    <div class="toolbar">
      <div class="toolbar__start">
        <h1 class="toolbar__title">Projects</h1>
      </div>
      <div class="toolbar__end">
        {#if !session.creatingProject && projects.length > 0}
          <Button variant="destructive" class="self-stretch" onclick={() => (confirming = { all: true })}>
            Remove all
          </Button>
        {/if}
        {#if !session.creatingProject}
          <Button variant="ghost" aria-label="New project" onclick={newProject}>
            <Plus class="text-foreground" strokeWidth={2} />
          </Button>
        {/if}
      </div>
    </div>
    <div class="scroll">
      {#if session.creatingProject}
        <NewProject onopen={showProject} oncancel={backToList} />
      {:else}
        {#if error}<p class="note error" role="alert">{error}</p>{/if}

        {#if confirming}
          <ConfirmDialog
            title={confirming.all ? 'Remove all projects?' : 'Remove project?'}
            oncancel={() => (confirming = null)}
          >
            {#if confirming.all}
              Remove all projects from the list? Their folders and files are <strong>not</strong> removed from your machine.
            {:else}
              Remove “{projectName(confirming.path)}” from the list? Its folder and files are <strong>not</strong> removed
              from your machine.
            {/if}
            {#snippet actions()}
              <Button variant="ghost" onclick={() => (confirming = null)}>Cancel</Button>
              <Button variant="destructive" onclick={confirmRemoval}>Yes</Button>
            {/snippet}
          </ConfirmDialog>
        {/if}

        {#if loaded && projects.length === 0}
          <p class="note">Click the plus icon to add projects.</p>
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
                    {projectName(project.path)}
                    <span class="muted">{project.path}</span>
                  </Button>
                  <Button
                    variant="destructive"
                    // size="sm"
                    class="self-center aspect-square"
                    aria-label={`Remove ${projectName(project.path)} from the list`}
                    onclick={() => (confirming = project)}
                  >
                    <Trash class="text-destructive" strokeWidth={2} />
                  </Button>
                </li>
              {/each}
            </ul>
          {/if}
        {/if}
      {/if}
    </div>
  {/if}
</section>

<style>
  .tools {
    display: flex;
    max-inline-size: 100%;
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
    max-inline-size: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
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
