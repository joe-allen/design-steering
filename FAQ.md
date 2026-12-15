# FAQ

### Why can a comment fetch fail on a layer that looks like a solid color?

Figma can return the comment and list the frame it belongs to, then return a server error when the app tries to read the layers inside another frame. That does not mean your comment is too deeply nested.

In one design, a screenshot layer had been kept as a colored shape after its image was removed. Removing those former image layers let the fetch finish. Figma did not report why they failed; this is not a general problem with image fills, and a screenshot-style layer name alone does not identify a bad layer.

Use the reported layer path to find the affected branch. If a former image layer is only providing a background, try replacing it with a new solid rectangle or putting the fill on the enclosing frame. Test the edit in a copy or keep it undoable. There is no need to flatten the design or move a working comment pin.

If the app offers **Save partial export**, it has confirmed some threads but could not check the whole page. Save to keep those matches as a separate run, or choose **Discard** to save nothing. Neither choice replaces an earlier run. After repairing the layer, choose **Sync** from the saved run for a fresh scan.

### Why does Sync ask me to replace a critique?

A complete **Sync** refreshes the same entry in **Critiques**. If it has unsent replies, drafts or queued actions, the app counts them before fetching. Choose **Cancel** to keep working or **Replace** to continue. Those updates are discarded only if the replacement succeeds; nothing is sent to Figma. A warning about a leftover backup means the new critique is already in place. The app will retry cleanup next time it opens.

### What does the app write in a project folder?

Only `DESIGN.md` (when you create one), `design-steering.json`, and the critique copies it made under `critiques/<name>/`. It does not edit `DESIGN.md` or `*-STEERING.md` files, and it never changes other files in the folder. A copy you edited is left as it is until you choose **Replace with latest**.

### Is it safe to commit `design-steering.json`?

It holds no Figma token and nothing from the private outbox, but it does list each linked page's Figma URL, so everyone who can read the repository can see those URLs. Opening them still requires access to the Figma file.

### Where do the starters come from, and are they the brands' own?

Starters are `DESIGN.md` files from Google's DESIGN.md examples (Apache-2.0) and VoltAgent's awesome-design-md collection (MIT), downloaded at a fixed commit and written unchanged. Brand-based starters are labelled "Inspired by …" and are not affiliated with or endorsed by the brands.

### Does checking DESIGN.md use an AI model?

No. The check runs the bundled DESIGN.md linter locally with Node, so it needs no model or API key.

### What happens to projects if I delete runs?

Nothing. Deleting runs in Critiques does not change any project, its links, or the critique copies in its folder. **Sync** on a link refreshes its newest matching run, or creates one if you deleted them all.
