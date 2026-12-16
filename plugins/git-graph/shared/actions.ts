import type { Action, Snapshot } from "./git";

export function tracking(state: Snapshot) {
  const current = state.refs.find((ref) => ref.kind === "local" && ref.name === state.branch);
  const remote = current?.remote || null;
  const target = current?.destination || (state.branch && "refs/heads/" + state.branch);
  const destination = target?.startsWith("refs/heads/") ? target.slice(11) : null;
  return { remote, destination };
}

export function changedCount(state: Snapshot) {
  return new Set([...state.staged, ...state.unstaged, ...state.conflicts].map((file) => file.path)).size;
}

// Keep the client buttons and the server's preconditions in sync.
export function unavailable(state: Snapshot, kind: Action["kind"]) {
  if (kind === "fetch") return state.remotes.length ? null : "noRemote";
  if (state.operation || state.conflicts.length) return "inProgress";
  if (kind === "stage") return state.unstaged.length ? null : "noChanges";
  if (kind === "unstage") return state.staged.length ? null : "noStaged";
  if (kind === "commit") return !state.branch ? "detached" : state.staged.length ? null : "noStaged";
  if (kind === "branch" || kind === "switch") return null;
  if (!state.head) return "noHead";
  if (kind === "stash") return changedCount(state) ? null : "noChanges";
  if (!state.branch) return "detached";
  if (kind === "push" || kind === "pull") {
    const { remote, destination } = tracking(state);
    if (!state.remotes.length) return "noRemote";
    if (!destination || (remote && !state.remotes.includes(remote))) return "noTracking";
    if (kind === "push") return null;
    if (!remote) return "noTracking";
  }
  return changedCount(state) ? "needsClean" : null;
}
