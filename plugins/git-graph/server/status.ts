import { createHash } from "node:crypto";
import { lstat, readdir } from "node:fs/promises";
import { basename, join } from "node:path";
import type { Change, GitRef, Snapshot, Stash } from "../shared/git";
import { fields, git } from "./git";

function records(raw: string) {
  // An undecodable byte must never turn into the path of a different file.
  if (raw.includes("\uFFFD")) throw new Error("A Git path or ref is not valid UTF-8.");
  return fields(raw);
}

export function parseStatus(raw: string) {
  let head: string | null = null;
  let branch: string | null = null;
  let upstream: string | null = null;
  let ahead = 0;
  let behind = 0;
  const staged: Change[] = [];
  const unstaged: Change[] = [];
  const conflicts: Change[] = [];
  const rows = records(raw);
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.startsWith("# ")) {
      const [, key, value, other] = row.split(" ");
      if (key === "branch.oid" && value !== "(initial)") head = value;
      if (key === "branch.head" && value !== "(detached)") branch = value;
      if (key === "branch.upstream") upstream = value;
      if (key === "branch.ab") {
        ahead = Number(value);
        behind = -Number(other);
      }
      continue;
    }
    if (row.startsWith("? ")) {
      unstaged.push({ path: row.slice(2).replace(/\/$/, ""), status: "?" });
      continue;
    }
    // Keep spaces, newlines and tabs in the path. In porcelain v2 -z the new name comes first.
    const kind = row[0];
    const count = kind === "1" ? 8 : kind === "2" ? 9 : kind === "u" ? 10 : 0;
    if (!count) continue;
    const parts = row.split(" ");
    const path = parts.slice(count).join(" ");
    const [x, y] = parts[1];
    const previous = kind === "2" ? rows[++i] : undefined;
    if (kind === "u") {
      conflicts.push({ path, status: parts[1] });
      continue;
    }
    if (x !== ".") staged.push({ path, status: x, previous: "RC".includes(x) ? previous : undefined });
    if (y !== ".") unstaged.push({ path, status: y, previous: "RC".includes(y) ? previous : undefined });
  }
  return { head, branch, upstream, ahead, behind, staged, unstaged, conflicts };
}

export function parseRefs(raw: string) {
  const refs: GitRef[] = [];
  for (const line of raw.split("\n")) {
    if (!line) continue;
    const [full, hash, type, peeled, peeledType, symbolic, remote, destination] = records(line + "\0");
    if (symbolic || (type !== "commit" && peeledType !== "commit")) continue;
    const kind = full.startsWith("refs/heads/") ? "local" : full.startsWith("refs/remotes/") ? "remote" : "tag";
    refs.push({
      kind, name: full.replace(/^refs\/(heads|remotes|tags)\//, ""),
      hash: peeledType === "commit" ? peeled : hash, remote, destination,
    });
  }
  return refs;
}

function parseStashes(raw: string) {
  const values = fields(raw);
  const stashes: Stash[] = [];
  for (let i = 0; i < values.length; i += 3) {
    stashes.push({ hash: values[i], label: values[i + 1], subject: values[i + 2] });
  }
  return stashes;
}

async function inProgress(root: string) {
  const dir = await git(root, ["rev-parse", "--absolute-git-dir"]);
  const files = new Set(await readdir(dir.replace(/\r?\n$/, "")));
  if (files.has("rebase-merge") || files.has("rebase-apply")) return "rebase";
  if (files.has("MERGE_HEAD")) return "merge";
  if (files.has("CHERRY_PICK_HEAD")) return "cherry-pick";
  if (files.has("REVERT_HEAD")) return "revert";
  if (files.has("BISECT_LOG")) return "bisect";
  if (files.has("sequencer")) return "sequencer";
  return null;
}

export async function snapshot(root: string): Promise<Snapshot> {
  const [raw, refList, stashList, remoteList, operation] = await Promise.all([
    git(root, ["status", "--porcelain=v2", "-z", "--branch", "--ahead-behind", "--renames", "-uall"]),
    git(root, ["for-each-ref", "--sort=-committerdate",
      "--format=%(refname)%00%(objectname)%00%(objecttype)%00%(*objectname)%00%(*objecttype)%00%(symref)%00%(upstream:remotename)%00%(upstream:remoteref)",
      "refs/heads", "refs/remotes", "refs/tags"]),
    git(root, ["stash", "list", "--no-show-signature", "-z", "--format=%H%x00%gd%x00%gs"]),
    git(root, ["remote", "-v"]),
    inProgress(root),
  ]);
  const status = parseStatus(raw);
  const digest = createHash("sha256").update(JSON.stringify([root, raw, operation, refList, stashList, remoteList]));
  // Porcelain records index blob IDs but not the contents of edited or untracked files.
  const work = [...status.unstaged, ...status.conflicts];
  for (let i = 0; i < work.length; i += 64) {
    const stamps = await Promise.all(work.slice(i, i + 64).map(async ({ path }) => {
      try {
        const stat = await lstat(join(root, path), { bigint: true });
        return [stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join("/");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return "-";
        throw error;
      }
    }));
    digest.update(stamps.join("\0"));
  }
  return {
    ...status, repository: basename(root), revision: digest.digest("hex"), operation,
    refsId: createHash("sha256").update(refList).digest("hex"),
    refs: parseRefs(refList), stashes: parseStashes(stashList),
    // Detect destination changes while a confirmation is open. Send only the names to the client.
    remotes: [...new Set(remoteList.split("\n").filter(Boolean).map((line) => line.split("\t")[0]))],
  };
}

export async function checkedSnapshot(root: string, revision: string) {
  const state = await snapshot(root);
  if (state.revision !== revision) throw new Error("GIT_GRAPH_STALE");
  return state;
}
