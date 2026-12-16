import type { Action, Snapshot } from "../shared/git";
import { tracking, unavailable } from "../shared/actions";
import { git } from "./git";
import { patch, pathsOf, singleHunk } from "./history";
import { checkedSnapshot } from "./status";

const writing = new Set<string>();
const network = { timeout: 60_000 };

function requireRef(state: Snapshot, name: string, hash: string, kind?: "local" | "remote") {
  const ref = state.refs.find((entry) =>
    entry.name === name && entry.hash === hash && entry.kind !== "tag" && (!kind || kind === entry.kind),
  );
  if (!ref) throw new Error("GIT_GRAPH_STALE");
  return (ref.kind === "local" ? "refs/heads/" : "refs/remotes/") + ref.name;
}

async function edit(root: string, state: Snapshot, action: Action) {
  const reason = unavailable(state, action.kind);
  if (reason) throw new Error("GIT_GRAPH_BLOCKED:" + reason);
  switch (action.kind) {
    case "stage":
    case "unstage": {
      const entries = action.kind === "stage" ? state.unstaged : state.staged;
      const files = action.path === undefined ? entries : entries.filter((file) => file.path === action.path);
      if (!files.length) throw new Error("GIT_GRAPH_STALE");
      if (action.hunk) {
        if (!action.path) throw new Error("Missing path for hunk.");
        const reverse = action.kind === "unstage";
        const source = { kind: reverse ? "staged" as const : "unstaged" as const, revision: state.revision };
        // Never apply patch text supplied by the client. Rebuild the exact preview
        // from this workspace and require both the file and patch IDs to match.
        const current = await patch(root, { source, path: action.path });
        if (!current.patchId || action.hunk.patchId !== current.patchId) throw new Error("GIT_GRAPH_STALE");
        await git(root, ["apply", "--cached", "--whitespace=nowarn", ...(reverse ? ["--reverse"] : []), "-"], {
          input: singleHunk(current.text, action.hunk.index, reverse),
        });
        return;
      }
      const paths = new Set(files.flatMap(pathsOf));
      // A literal pathspec still recurses into a directory. When a file becomes
      // a folder (or vice versa), do not quietly change another displayed entry.
      const deletionOnly = action.kind === "stage" && files.every((file) => file.status === "D");
      if (action.path && !deletionOnly) {
        const overlaps = entries.some((entry) => entry !== files[0] && pathsOf(entry).some((other) =>
          [...paths].some((path) => path === other || path.startsWith(other + "/") || other.startsWith(path + "/")),
        ));
        if (overlaps) throw new Error("GIT_GRAPH_OVERLAP");
      }
      // Explicit literal NUL-delimited pathspecs keep bulk actions scoped to the reviewed list.
      const command = action.kind === "stage" ? ["add", deletionOnly ? "-u" : "-A"] : ["reset", "-q"];
      await git(root, [...command, "--pathspec-from-file=-", "--pathspec-file-nul"], {
        input: [...paths].join("\0") + "\0", literalPaths: true,
      });
      return;
    }
    case "commit":
      await git(root, ["commit", "--quiet", "--file=-"], { input: action.message + "\n" });
      return;
    case "switch":
      requireRef(state, action.branch, action.hash, "local");
      await git(root, ["switch", "--no-overwrite-ignore", "--no-guess", "--", action.branch]);
      return;
    case "branch": {
      if (/^(-|HEAD$|refs\/)/.test(action.branch)) throw new Error("Invalid branch name.");
      await git(root, ["check-ref-format", "--branch", action.branch]);
      await git(root, ["check-ref-format", "refs/heads/" + action.branch]);
      const start = action.track
        ? ["--track", "--", requireRef(state, action.track, action.hash, "remote")]
        : ["--no-track", "--", action.hash];
      await git(root, ["switch", "--no-overwrite-ignore", "-c", action.branch, ...start]);
      return;
    }
    case "merge": {
      const ref = requireRef(state, action.branch, action.hash);
      await git(root, ["merge", "--no-autostash", "--no-overwrite-ignore", "--no-edit", "--no-stat", "--", ref]);
      return;
    }
    case "cherryPick":
      await git(root, ["cherry-pick", action.hash]);
      return;
    case "stash":
      await git(root, ["stash", "push", "--include-untracked", ...(action.message ? ["-m", action.message] : []), "--"]);
      return;
    case "apply":
      if (!state.stashes.some((stash) => stash.hash === action.hash)) throw new Error("GIT_GRAPH_STALE");
      await git(root, ["stash", "apply", action.hash]);
      return;
    case "fetch":
    case "push":
    case "pull": {
      const { remote, destination } = tracking(state);
      if (!state.remotes.includes(action.remote)) throw new Error("Unknown remote.");
      if (action.kind === "fetch") {
        await git(root, ["fetch", "--no-prune", "--no-recurse-submodules", "--", action.remote], network);
        return;
      }
      if ((remote && action.remote !== remote) || !destination) throw new Error("GIT_GRAPH_STALE");
      const target = "refs/heads/" + destination;
      if (action.kind === "pull") {
        await git(root, [
          "pull", "--ff-only", "--no-rebase", "--no-autostash", "--no-recurse-submodules",
          "--", action.remote, target,
        ], network);
      } else {
        await git(root, [
          "-c", "remote." + action.remote + ".mirror=false", "push", "--no-follow-tags", "--recurse-submodules=no",
          ...(remote ? [] : ["--set-upstream"]), "--", action.remote, "refs/heads/" + state.branch + ":" + target,
        ], network);
      }
    }
  }
}

export async function perform(root: string, revision: string, action: Action) {
  if (writing.has(root)) throw new Error("GIT_GRAPH_BUSY");
  writing.add(root);
  try {
    const state = await checkedSnapshot(root, revision);
    await edit(root, state, action);
    return { summary: action.kind };
  } finally {
    writing.delete(root);
  }
}
