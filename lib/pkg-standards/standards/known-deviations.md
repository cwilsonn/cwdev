# Known deviations

Places where the code does not (yet) follow the standards. They are not exceptions to the rules: each is a to-do. Remove an entry when it is fixed.

- **Table names**: `server/db/schema` in the layers uses singular names (`role`, `permission`, `user`, `session`), the template app's own tables are plural (`projects`, `tasks`). Pick singular and migrate the template, or document plural for app tables.
- **List pages log a hydration mismatch** in the server profile (`/projects`, `/tasks`); tracked in mdpm.
- **`shell-playbook` (mdpm doc)** still describes the retired toolbar and two confirm components.
- **`/tasks` has no "New task" action** although the listing recipe allows one: a task cannot be created without a project, so creation lives on the project's task list.
