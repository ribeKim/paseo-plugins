import type { PluginWorkspaceSnapshot } from "@getpaseo/plugin";

type Candidate = Pick<PluginWorkspaceSnapshot,
  "background" | "archivingAt" | "projectKind" | "kind" | "branch" | "name" | "title" |
  "projectDisplayName" | "directory" | "createdAt" | "lastPromptAt">;

export function isGitWorkspace(workspace: Candidate) {
  return !workspace.background && !workspace.archivingAt &&
    (workspace.projectKind === "git" || workspace.kind === "worktree" || !!workspace.branch);
}

export function matchesWorkspace(workspace: Candidate, needle: string) {
  return isGitWorkspace(workspace) && (!needle ||
    [workspace.projectDisplayName, workspace.title, workspace.name, workspace.branch, workspace.directory]
      .some((value) => value?.toLowerCase().includes(needle)));
}

export function recentFirst(a: Candidate, b: Candidate) {
  const date = (workspace: Candidate) => workspace.lastPromptAt ?? workspace.createdAt ?? "";
  return date(b).localeCompare(date(a)) || a.projectDisplayName.localeCompare(b.projectDisplayName)
    || a.name.localeCompare(b.name);
}

export function workspaceLabel(project: string, title: string) {
  if (!title) return project;
  if (!project || project.toLowerCase() === title.toLowerCase()) return title;
  return project + " · " + title;
}
