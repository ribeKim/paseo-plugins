import { describe, expect, it } from "vitest";
import { isGitWorkspace, matchesWorkspace, recentFirst, workspaceLabel } from "../client/workspaces";

const project: Parameters<typeof isGitWorkspace>[0] = {
  name: "atlas", title: "Map editor", projectDisplayName: "Atlas", directory: "/projects/atlas",
  kind: "local_checkout", projectKind: "git", branch: "feature/maps", background: false,
  archivingAt: null, lastPromptAt: null, createdAt: "2026-12-12T10:00:00Z",
};

describe("sidebar workspace selection", () => {
  it("shows Git checkouts and worktrees, including detached HEAD, but hides background, archiving and plain folders", () => {
    expect(isGitWorkspace({ ...project, branch: null })).toBe(true);
    expect(isGitWorkspace({ ...project, kind: "worktree", projectKind: "directory", branch: null })).toBe(true);
    expect(isGitWorkspace({ ...project, projectKind: "non_git", kind: "directory", branch: null })).toBe(false);
    expect(isGitWorkspace({ ...project, background: true })).toBe(false);
    expect(isGitWorkspace({ ...project, archivingAt: "2026-12-16T02:00:00Z" })).toBe(false);
  });

  it("searches project, workspace, branch and directory without making hidden items selectable", () => {
    for (const needle of ["atlas", "editor", "feature/maps", "projects/"]) {
      expect(matchesWorkspace(project, needle)).toBe(true);
      expect(matchesWorkspace({ ...project, background: true }, needle)).toBe(false);
    }
    expect(matchesWorkspace(project, "other")).toBe(false);
  });

  it("uses the newest prompt or creation time, with undated workspaces last", () => {
    const latest = { ...project, lastPromptAt: "2026-12-16T03:12:00Z" };
    const undated = { ...project, createdAt: null };
    expect([undated, project, latest].sort(recentFirst)).toEqual([latest, project, undated]);
  });

  it("keeps distinct worktree labels and avoids repeating case-only names", () => {
    expect(workspaceLabel("atlas", "Atlas")).toBe("Atlas");
    expect(workspaceLabel("Atlas", "Map editor")).toBe("Atlas · Map editor");
    expect(workspaceLabel("Atlas", "")).toBe("Atlas");
  });
});
