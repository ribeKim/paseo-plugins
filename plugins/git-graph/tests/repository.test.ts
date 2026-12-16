import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { actionRpc, historyRpc, inspectRpc, patchRpc, snapshotRpc, type Action } from "../shared/git";
import { perform } from "../server/actions";
import { rootOf } from "../server/git";
import { history, inspect, patch } from "../server/history";
import { snapshot } from "../server/status";

let root: string;
let temp: string;
function run(...args: string[]) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trimEnd();
}
function write(path: string, text: string | Buffer) {
  writeFileSync(join(root, path), text);
}
function seed() {
  write("file.txt", "base\n");
  run("add", ".");
  run("commit", "-m", "Initial commit");
  return run("rev-parse", "HEAD");
}
async function read() {
  return snapshotRpc.output.parse(await snapshot(root));
}
async function act(action: Action) {
  const { revision } = await read();
  return perform(root, revision, action);
}
async function preview(kind: "staged" | "unstaged" | "conflict", path: string) {
  const { revision } = await read();
  return patchRpc.output.parse(await patch(root, { source: { kind, revision }, path }));
}
const firstPage = { start: null, offset: 0 };

beforeEach(() => {
  temp = mkdtempSync(join(tmpdir(), "git-graph-tests-"));
  vi.stubEnv("GIT_CONFIG_GLOBAL", join(temp, "global"));
  vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
  root = join(temp, "repository");
  mkdirSync(root);
  run("init", "-q", "-b", "main");
  run("config", "user.name", "Graph Tests");
  run("config", "user.email", "graph@example.test");
});
afterEach(() => {
  rmSync(temp, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

describe("Git Graph", () => {
  it("supports an unborn branch, literal odd filenames and first-commit patches", async () => {
    const name = process.platform === "win32" ? "[글] - 이름.txt" : ":(glob)* 한글\nline\t.txt";
    write(name, "first\n");
    write("-other", "untouched\n");
    expect((await history(root, firstPage)).commits).toEqual([]);
    expect((await read()).head).toBeNull();
    expect((await preview("unstaged", name)).text).toContain("+first");
    await act({ kind: "stage", path: name });
    expect((await read()).staged.map((file) => file.path)).toEqual([name]);
    expect((await preview("staged", name)).text).toContain("+first");
    await act({ kind: "unstage", path: name });
    expect((await read()).staged).toHaveLength(0);
    expect(existsSync(join(root, name))).toBe(true);
    await act({ kind: "stage", path: name });
    await act({ kind: "commit", message: "Add file\n\nBody with $() and quotes" });
    const page = historyRpc.output.parse(await history(root, firstPage));
    expect(page.commits).toMatchObject([{ subject: "Add file", parents: [], author: "Graph Tests" }]);
    const range = { hash: page.commits[0].hash };
    const detail = inspectRpc.output.parse(await inspect(root, range));
    expect(detail.files).toMatchObject([{ path: name, status: "A", added: 1, removed: 0 }]);
    expect(detail.message).toContain("Body with $()");
    expect((await patch(root, { source: { kind: "history", range }, path: name })).text).toContain("+first");
    expect(run("ls-files", "--", "-other")).toBe("");
  });

  it("separates index and working copies and rejects stale writes", async () => {
    seed();
    write("file.txt", "staged\n");
    await act({ kind: "stage" });
    write("file.txt", "unstaged\n");
    expect((await preview("staged", "file.txt")).text).toContain("+staged");
    expect((await preview("unstaged", "file.txt")).text).toContain("+unstaged");
    const { revision } = await read();
    write("file.txt", "changed externally\n");
    await expect(perform(root, revision, { kind: "stage" })).rejects.toThrow("GIT_GRAPH_STALE");
    await act({ kind: "commit", message: "Index only" });
    expect(run("show", "HEAD:file.txt")).toBe("staged");
    expect(readFileSync(join(root, "file.txt"), "utf8")).toBe("changed externally\n");
    await expect(act({ kind: "stage", path: "other" })).rejects.toThrow("GIT_GRAPH_STALE");
  });

  it("never stages or unstages extra paths when a file becomes a directory", async () => {
    seed();
    rmSync(join(root, "file.txt"));
    mkdirSync(join(root, "file.txt"));
    const path = "file.txt/new.txt";
    write(path, "do not silently include me");
    await expect(act({ kind: "stage", path })).rejects.toThrow("OVERLAP");
    expect((await read()).staged).toEqual([]);
    await act({ kind: "stage", path: "file.txt" });
    expect(run("diff", "--cached", "--name-status")).toBe("D\tfile.txt");
    await act({ kind: "stage", path });
    expect((await read()).staged).toHaveLength(2);
    expect((await preview("staged", "file.txt")).text).not.toContain("do not silently include me");
    await expect(act({ kind: "unstage", path: "file.txt" })).rejects.toThrow("OVERLAP");
    expect((await read()).staged).toHaveLength(2);
    await act({ kind: "unstage" });
    expect((await read()).staged).toHaveLength(0);
    expect(readFileSync(join(root, path), "utf8")).toBe("do not silently include me");
  });

  it("shows and unstages both halves of renames, including subsequent edits", async () => {
    seed();
    const name = "renamed file.txt";
    renameSync(join(root, "file.txt"), join(root, name));
    await act({ kind: "stage" });
    write(name, "new contents\n");
    const state = await read();
    expect(state.staged).toMatchObject([{ path: name, status: "R", previous: "file.txt" }]);
    expect(state.unstaged).toMatchObject([{ path: name, status: "M" }]);
    expect((await preview("staged", name)).text).toContain("rename from file.txt");
    await act({ kind: "unstage", path: name });
    expect(run("diff", "--cached")).toBe("");
    write(name, "base\n");
    await act({ kind: "stage" });
    await act({ kind: "commit", message: "Rename" });
    const range = { hash: run("rev-parse", "HEAD") };
    expect((await inspect(root, range)).files[0]).toMatchObject({ status: "R", previous: "file.txt", path: name });
    expect((await patch(root, { source: { kind: "history", range }, path: name })).text).toContain("rename from");
  });

  it("resolves annotated tags, two-parent merges and explicit comparisons", async () => {
    const base = seed();
    run("tag", "-am", "First", "v1");
    await act({ kind: "branch", branch: "topic/graph", hash: base });
    write("topic", "topic\n");
    await act({ kind: "stage" });
    await act({ kind: "commit", message: "Topic" });
    const topic = run("rev-parse", "HEAD");
    await act({ kind: "switch", branch: "main", hash: base });
    write("main", "main\n");
    await act({ kind: "stage" });
    await act({ kind: "commit", message: "Main" });
    await act({ kind: "merge", branch: "topic/graph", hash: topic });
    const state = await read();
    expect(state.refs).toContainEqual(expect.objectContaining({ name: "v1", hash: base }));
    const { commits } = await history(root, firstPage);
    expect(commits[0].parents).toHaveLength(2);
    const hash = commits[0].hash;
    expect((await inspect(root, { hash })).files.map((file) => file.path)).toEqual(["topic"]);
    expect((await inspect(root, { hash, base: topic })).files.map((file) => file.path)).toEqual(["main"]);
    expect((await inspect(root, { hash, base })).files).toHaveLength(2);
    expect((await history(root, { start: topic, offset: 0 })).commits.map((commit) => commit.hash)).toEqual([topic, base]);
  });

  it("keeps stashes after applying and previews untracked files", async () => {
    seed();
    write("file.txt", "update\n");
    write("extra", "extra\n");
    await act({ kind: "stash", message: "save" });
    const state = await read();
    expect(state.unstaged).toHaveLength(0);
    expect(state.stashes[0].subject).toContain("save");
    const range = { hash: state.stashes[0].hash, stash: true };
    expect((await inspect(root, range)).files.map((file) => file.path)).toEqual(["file.txt", "extra"]);
    expect((await patch(root, { source: { kind: "history", range }, path: "extra" })).text).toContain("+extra");
    await act({ kind: "apply", hash: range.hash });
    expect((await read()).unstaged).toHaveLength(2);
    expect((await read()).stashes).toHaveLength(1);
  });

  it("preserves conflicts and refuses implicit resolution or a second merge", async () => {
    const base = seed();
    run("switch", "-c", "topic");
    write("file.txt", "left\n");
    run("commit", "-am", "Left");
    const hash = run("rev-parse", "HEAD");
    await act({ kind: "switch", branch: "main", hash: base });
    write("file.txt", "right\n");
    run("commit", "-am", "Right");
    await expect(act({ kind: "merge", branch: "topic", hash })).rejects.toThrow();
    const state = await read();
    expect(state.operation).toBe("merge");
    expect(state.conflicts).toMatchObject([{ status: "UU", path: "file.txt" }]);
    expect((await preview("conflict", "file.txt")).text).toContain("<<<<<<<");
    await expect(act({ kind: "stage" })).rejects.toThrow("inProgress");
    await expect(act({ kind: "merge", branch: "topic", hash })).rejects.toThrow("inProgress");
  });

  it("validates requests and refuses paths outside of the change set", async () => {
    const hash = seed();
    const { revision } = await read();
    for (const path of ["/etc/passwd", "../file", ".", "test/../file", "file\0other"]) {
      expect(actionRpc.input.safeParse({ workspaceId: "w", revision, action: { kind: "stage", path } }).success).toBe(false);
    }
    await expect(patch(root, { source: { kind: "unstaged", revision }, path: "file.txt" })).rejects.toThrow("STALE");
    await expect(act({ kind: "branch", branch: "-f", hash })).rejects.toThrow();
    await expect(act({ kind: "branch", branch: "@{-1}", hash })).rejects.toThrow();
    expect(run("branch", "--show-current")).toBe("main");
    expect(actionRpc.input.safeParse({ workspaceId: "w", revision, action: { kind: "cherryPick", hash: "--abort" } }).success).toBe(false);
    expect(await rootOf(join(root, "."))).toContain("repository");
    await expect(rootOf(temp)).rejects.toThrow();
  });

  it("treats binary and large patches as bounded previews", async () => {
    write("binary", Buffer.from([1, 0, 1, 2]));
    write("big", "content".repeat(60000));
    expect((await preview("unstaged", "binary")).binary).toBe(true);
    const { text, truncated } = await preview("unstaged", "big");
    expect(truncated).toBe(true);
    expect(text.length).toBeLessThanOrEqual(192 * 1024);
  });

  it("stages one verified hunk and reverses only the selected staged hunk", async () => {
    const path = "file with spaces 한글";
    const base = Array.from({ length: 32 }, (_, i) => "line " + i).join("\n");
    const changed = base.replace("line 0", "first\ninserted").replace("line 30", "last");
    write(path, base);
    run("add", ".");
    run("commit", "-m", "Base");
    write(path, changed);
    const { patchId } = await preview("unstaged", path);
    expect(patchId).toMatch(/^[0-9a-f]{64}$/);
    await expect(act({ kind: "stage", path, hunk: { index: 2, patchId: patchId! } })).rejects.toThrow("STALE");
    await act({ kind: "stage", path, hunk: { index: 1, patchId: patchId! } });
    expect(run("show", ":" + path)).toBe(base.replace("line 30", "last"));
    await expect(act({ kind: "stage", path, hunk: { index: 0, patchId: patchId! } })).rejects.toThrow("STALE");
    await act({ kind: "stage", path });
    const staged = await preview("staged", path);
    await act({ kind: "unstage", path, hunk: { index: 1, patchId: staged.patchId! } });
    expect(run("show", ":" + path)).toBe(base.replace("line 0", "first\ninserted"));
    expect(readFileSync(join(root, path), "utf8")).toBe(changed);
    expect((await read()).staged).toHaveLength(1);
    expect((await read()).unstaged).toHaveLength(1);
  });

  it("pushes just one branch, fetches, fast-forwards and tracks a remote branch", async () => {
    seed();
    const bare = join(temp, "remote.git");
    run("init", "--bare", "-b", "main", bare);
    run("remote", "add", "origin", bare);
    const remote = "origin";
    await act({ kind: "push", remote });
    expect((await read()).upstream).toBe("origin/main");
    const other = join(temp, "other");
    run("clone", bare, other);
    const elsewhere = (...args: string[]) => run("-C", other, ...args);
    writeFileSync(join(other, "new"), "new\n");
    elsewhere("add", ".");
    elsewhere("-c", "user.name=Other", "-c", "user.email=other@example.test", "commit", "-m", "Remote");
    elsewhere("push", "origin", "main", "HEAD:refs/heads/next");
    await act({ kind: "fetch", remote });
    expect((await read()).behind).toBe(1);
    await act({ kind: "pull", remote });
    expect((await read()).behind).toBe(0);
    const hash = run("rev-parse", "HEAD");
    await act({ kind: "branch", branch: "next", hash, track: "origin/next" });
    expect((await read()).upstream).toBe("origin/next");
    write("file.txt", "local\n");
    run("commit", "-am", "Local");
    await act({ kind: "push", remote });
    expect(run("--git-dir=" + bare, "rev-parse", "main")).toBe(hash);
    expect(run("--git-dir=" + bare, "rev-parse", "next")).toBe(run("rev-parse", "HEAD"));
    await expect(act({ kind: "push", remote: "other" })).rejects.toThrow();
  });

  it("loads the next history page without losing branch tips or repeating the boundary", async () => {
    const input = Array.from({ length: 157 }, (_, i) => [
      "commit refs/heads/main", "committer Graph <test@example.test> " + (1700000000 + i) + " +0000",
      "data " + String(i).length, String(i), "",
    ].join("\n")).join("\n") + "done\n";
    execFileSync("git", ["fast-import", "--quiet"], { cwd: root, input });
    const top = await history(root, firstPage);
    expect(top.more).toBe(true);
    const older = await history(root, { ...firstPage, ...top.next });
    expect(older.more).toBe(false);
    const all = [...top.commits, ...older.commits];
    expect(all.map((entry) => entry.hash)).toEqual(run("rev-list", "HEAD").split("\n"));
    expect(top.commits.at(-1)!.parents).toEqual([older.commits[0].hash]);
    const found = await history(root, { ...firstPage, search: all.at(-1)!.hash.toUpperCase() });
    expect(found.commits.map((item) => item.subject)).toEqual(["0"]);
    const byAuthor = await history(root, { ...firstPage, search: "graph" });
    expect(byAuthor.commits).toEqual(top.commits);
    run("commit", "--allow-empty", "-m", "Another tip");
    await expect(history(root, { ...firstPage, ...top.next })).rejects.toThrow("GIT_GRAPH_STALE");
  });

  it("keeps linked worktree writes independent and handles detached HEAD", async () => {
    const base = seed();
    const other = join(temp, "linked");
    run("worktree", "add", "-b", "linked", other);
    writeFileSync(join(other, "file.txt"), "changed\n");
    const linked = await snapshot(other);
    expect(linked.branch).toBe("linked");
    await perform(other, linked.revision, { kind: "stage", path: "file.txt" });
    expect((await read()).staged).toHaveLength(0);
    expect((await snapshot(other)).staged).toHaveLength(1);
    await expect(act({ kind: "switch", branch: "linked", hash: base })).rejects.toThrow();
    run("switch", "--detach", base);
    expect((await read()).branch).toBeNull();
    await expect(act({ kind: "commit", message: "Detached" })).rejects.toThrow("detached");
    await act({ kind: "branch", branch: "from-detached", hash: base });
    expect((await read()).branch).toBe("from-detached");
  });

  it("applies one commit without switching branches or allowing overlapping writers", async () => {
    seed();
    run("switch", "-c", "topic");
    write("pick.txt", "selected");
    run("add", "pick.txt");
    run("commit", "-m", "Pick this");
    const hash = run("rev-parse", "HEAD");
    run("switch", "main");
    write("local.txt", "local");
    run("add", "local.txt");
    run("commit", "-m", "Stay here");
    const { revision } = await read();
    const first = perform(root, revision, { kind: "cherryPick", hash });
    await expect(perform(root, revision, { kind: "cherryPick", hash })).rejects.toThrow("GIT_GRAPH_BUSY");
    await first;
    expect(run("log", "-1", "--format=%s")).toBe("Pick this");
    expect((await read()).branch).toBe("main");
    expect(run("show", "HEAD:local.txt")).toBe("local");
    expect(run("show", "HEAD:pick.txt")).toBe("selected");
  });

  it("retains the index after a rejecting commit hook and ignores an inherited index override", async () => {
    const head = seed();
    write("file.txt", "modified\n");
    const hook = join(root, ".git", "hooks", "pre-commit");
    mkdirSync(join(root, ".git", "hooks"), { recursive: true });
    writeFileSync(hook, "#!/bin/sh\necho 'hook rejected' >&2\nexit 1\n", { mode: 0o755 });
    vi.stubEnv("GIT_INDEX_FILE", join(temp, "other-index"));
    await act({ kind: "stage" });
    await expect(act({ kind: "commit", message: "Rejected" })).rejects.toThrow("hook rejected");
    expect(existsSync(join(temp, "other-index"))).toBe(false);
    expect((await read()).head).toBe(head);
    expect((await read()).staged).toMatchObject([{ path: "file.txt" }]);
  });

  it("refuses diverged push and pull without rewriting either tip", async () => {
    seed();
    const bare = join(temp, "remote.git");
    run("init", "--bare", "-b", "main", bare);
    run("remote", "add", "origin", bare);
    const remote = "origin";
    await act({ kind: "push", remote });
    run("switch", "-c", "other");
    run("commit", "--allow-empty", "-m", "Remote work");
    const upstream = run("rev-parse", "HEAD");
    run("push", remote, "HEAD:main");
    run("switch", "main");
    run("commit", "--allow-empty", "-m", "Local work");
    const local = run("rev-parse", "HEAD");
    expect(await read()).toMatchObject({ ahead: 1, behind: 1 });
    await expect(act({ kind: "pull", remote })).rejects.toThrow();
    await expect(act({ kind: "push", remote })).rejects.toThrow();
    expect(run("rev-parse", "main")).toBe(local);
    expect(run("--git-dir=" + bare, "rev-parse", "main")).toBe(upstream);
    expect((await read()).operation).toBeNull();
  });

  it("invalidates an open push confirmation if the remote URL changes without exposing the URL", async () => {
    seed();
    const remote = "origin";
    const old = join(temp, "old.git");
    const next = join(temp, "next.git");
    run("init", "--bare", old);
    run("init", "--bare", next);
    run("remote", "add", remote, old);
    const state = await read();
    expect(JSON.stringify(state)).not.toContain(old);
    expect(state.remotes).toEqual([remote]);
    run("remote", "set-url", "--push", remote, next);
    await expect(perform(root, state.revision, { kind: "push", remote })).rejects.toThrow("STALE");
    expect(run("--git-dir=" + next, "branch", "--list")).toBe("");
  });
});
