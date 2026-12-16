import type { RpcInput } from "@getpaseo/plugin";
import { createHash } from "node:crypto";
import { lstat } from "node:fs/promises";
import { join } from "node:path";
import type { Change, Commit, Inspection, Range, historyRpc, patchRpc } from "../shared/git";
import { fields, git, run } from "./git";
import { checkedSnapshot } from "./status";

const pageSize = 150;
const patchLimit = 192 * 1024;
const logOptions = ["--no-notes", "--no-show-signature", "-z", "--encoding=UTF-8"];
const diffOptions = ["--no-ext-diff", "--no-textconv", "--no-color", "--find-renames", "--src-prefix=a/", "--dst-prefix=b/"];
const tree = ["diff-tree", "--no-commit-id", "--root", "-r", ...diffOptions];

export async function history(root: string, { start, offset, search, after }: Omit<RpcInput<typeof historyRpc>, "workspaceId">) {
  const needle = search?.trim().toLowerCase();
  const limit = needle ? 2500 : pageSize;
  const overlap = after && offset > 0 ? 1 : 0;
  const values = fields(await git(root, [
    "log", ...logOptions, "--date-order", "--format=%H%x00%P%x00%an%x00%at%x00%s%x00" + (needle ? "%D" : ""),
    "--skip=" + (offset - overlap), "--max-count=" + (limit + overlap + 1),
    ...(start ? [start] : ["--branches", "--remotes", "--tags", "--ignore-missing", "HEAD"]), "--",
  ]));
  // Check the last scanned commit before appending, in case another tool moved a ref.
  if (overlap && values[0] !== after) throw new Error("GIT_GRAPH_STALE");
  const commits: Commit[] = [];
  let scanned = 0;
  let lastHash = after;
  while (scanned < limit && commits.length < pageSize && (overlap + scanned) * 6 < values.length) {
    const i = (overlap + scanned++) * 6;
    lastHash = values[i];
    if (needle && ![values[i], values[i + 2], values[i + 4], values[i + 5]]
      .some((part) => part.toLowerCase().includes(needle))) continue;
    commits.push({
      hash: values[i], parents: values[i + 1].split(" ").filter(Boolean),
      author: values[i + 2], time: Number(values[i + 3]), subject: values[i + 4].slice(0, 2048),
    });
  }
  return { commits, more: (scanned + overlap) * 6 < values.length, next: { offset: offset + scanned, after: lastHash } };
}

// --raw --numstat -z emits the status records first, then counts in the same order.
// Renames have two NUL-separated paths in both sections. A binary count is "-".
export function parseChanges(text: string) {
  const values = fields(text);
  const files: Change[] = [];
  let index = 0;
  while (values[index]?.startsWith(":")) {
    const status = values[index++].split(" ").pop()![0];
    const previous = "RC".includes(status) ? values[index++] : undefined;
    files.push({ status, previous, path: values[index++] });
  }
  for (const file of files) {
    const counts = values[index++]?.match(/^(\d+|-)\t(\d+|-)\t/);
    if (!counts) throw new Error("Invalid Git diff statistics.");
    file.added = counts[1] === "-" ? null : Number(counts[1]);
    file.removed = counts[2] === "-" ? null : Number(counts[2]);
    if (file.previous) index += 2;
  }
  return files;
}

async function details(root: string, range: Range) {
  const [p, author, time, message] = fields(await git(root, [
    "show", "-s", ...logOptions, "--format=%P%x00%an%x00%at%x00%B", range.hash, "--",
  ]));
  const parents = p.split(" ").filter(Boolean);
  return {
    parents, author, time: Number(time), message: message.trimEnd(),
    base: range.base ?? parents[0] ?? null,
  };
}

function revisions(range: Range, { base, parents }: Pick<Inspection, "base" | "parents">) {
  const pairs = [base ? [base, range.hash] : [range.hash]];
  // Stash's second parent is its index. A third (root) commit holds untracked files.
  if (range.stash && parents[2]) pairs.push([parents[2]]);
  return pairs;
}

export async function inspect(root: string, range: Range): Promise<Inspection> {
  const info = await details(root, range);
  const groups = await Promise.all(revisions(range, info).map(async (pair) =>
    parseChanges(await git(root, [...tree, "--raw", "--numstat", "-z", ...pair, "--"])),
  ));
  return { ...info, files: groups.flat() };
}

export function pathsOf(file: Change) {
  return file.previous && file.status === "R" ? [file.previous, file.path] : [file.path];
}

// A file-to-directory replacement shares a recursive pathspec. Limit the
// preview to the side the user chose instead of mixing in its descendants.
function pathFilter(file: Change) {
  return file.status === "A" || file.status === "D" ? ["--diff-filter=" + file.status] : [];
}

export async function patch(root: string, { source, path }: Pick<RpcInput<typeof patchRpc>, "source" | "path">) {
  let args: string[];
  let noIndex = false;
  let modified = false;
  if (source.kind === "history") {
    const info = await inspect(root, source.range);
    const file = info.files.find((entry) => entry.path === path);
    if (!file) throw new Error("File is not part of this change.");
    const pairs = revisions(source.range, info);
    let pair = pairs[0];
    if (pairs[1] && await git(root, ["ls-tree", "-z", pairs[1][0], "--", path], { literalPaths: true })) pair = pairs[1];
    args = [...tree, "--patch", ...pathFilter(file), ...pair, "--", ...pathsOf(file)];
  } else {
    const status = await checkedSnapshot(root, source.revision);
    const files = source.kind === "conflict" ? status.conflicts : status[source.kind];
    const file = files.find((entry) => entry.path === path);
    if (!file) throw new Error("GIT_GRAPH_STALE");
    if (file.status === "?") {
      const stat = await lstat(join(root, file.path));
      if (!stat.isFile() && !stat.isSymbolicLink()) throw new Error("No preview for this file type.");
      noIndex = true;
      args = ["diff", "--no-index", ...diffOptions, "--", "/dev/null", file.path];
    } else {
      const mode = source.kind === "staged" ? ["--cached"] : source.kind === "conflict" ? ["--ours"] : [];
      modified = source.kind !== "conflict" && file.status === "M";
      args = ["diff", ...mode, ...diffOptions, "--unified=3", ...pathFilter(file), "--", ...pathsOf(file)];
    }
  }
  const { text, truncated } = await run(root, args, {
    limit: patchLimit, truncate: true, codes: noIndex ? [0, 1] : [0], literalPaths: true,
  });
  const lines = text.split("\n", 2501);
  const clipped = truncated || lines.length > 2500;
  const binary = /^Binary files .* differ$/m.test(text) || text.includes("\0");
  // Limit partial staging to complete regular-file text patches with no metadata changes.
  const partial = modified && !clipped && !binary && !text.includes("\uFFFD") &&
    /^diff --git .*\nindex [\da-f]+\.\.[\da-f]+ 100(644|755)\n--- .*\n\+\+\+ .*\n@@ -/.test(text);
  return {
    text: lines.slice(0, 2500).join("\n"), truncated: clipped, binary,
    patchId: partial ? createHash("sha256").update(text).digest("hex") : null,
  };
}

export function singleHunk(text: string, index: number, reverse: boolean) {
  const [header, ...parts] = text.split(/(?=^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@)/m);
  if (!parts[index]) throw new Error("GIT_GRAPH_STALE");
  // Earlier hunks are absent from this patch. Point Git at the corresponding input
  // line, even if repeated code occurs at the offset of the original full diff.
  const part = parts[index].replace(/^@@ -(\d+)(,\d+)? \+(\d+)(,\d+)? @@/,
    (_, before, oldCount = "", after, newCount = "") => {
      const line = reverse ? after : before;
      return "@@ -" + line + oldCount + " +" + line + newCount + " @@";
    });
  return header + part;
}
