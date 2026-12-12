# Working conventions

- Every new project gets its own GitHub repository. Never add a new
  project to an existing, unrelated repository.
- Make changes as commits, one commit per unit of work. Don't batch
  unrelated changes together, and don't leave work uncommitted.
- Write commit messages in Linux kernel mailing list style:

      area: short imperative summary, no trailing period

      Body wrapped at 72 columns. Say what changed and why, not how.
      Separate paragraphs with blank lines.

  The subject is "subsystem: summary", 50-72 characters, in the
  imperative mood ("add", "fix", "drop", not "added" or "adds").
  Examples: "data: correct Lisbon rents", "map: shade selected country".

# This project

- `data/places.mjs` holds the dataset; `src/index.html` is the template.
- Run `npm install && npm run build` to regenerate `index.html`, and
  commit the built `index.html` with the source change that produced it.
