import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const oid = z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/);
const name = z.string().min(1).max(1024).regex(/^[^\0\r\n]+$/);
const path = z.string().min(1).max(16384).refine((value) =>
  !value.includes("\0") && !value.startsWith("/") &&
  !value.split("/").some((part) => !part || part === "." || part === ".."),
);
const workspace = z.object({ workspaceId: z.string().min(1).max(4096) });
const file = z.object({
  path, previous: path.optional(), status: z.string(),
  added: z.number().nullable().optional(), removed: z.number().nullable().optional(),
});
const ref = z.object({
  kind: z.enum(["local", "remote", "tag"]),
  name, hash: oid, remote: z.string(), destination: z.string(),
});
const commit = z.object({
  hash: oid, parents: z.array(oid), author: z.string(), time: z.number(), subject: z.string(),
});
const stash = z.object({ hash: oid, label: z.string(), subject: z.string() });

export const snapshotRpc = defineRpc({
  name: "git.snapshot",
  input: workspace,
  output: z.object({
    repository: z.string(), revision: oid, refsId: oid, head: oid.nullable(), branch: z.string().nullable(),
    upstream: z.string().nullable(), ahead: z.number(), behind: z.number(),
    operation: z.string().nullable(), staged: file.array(), unstaged: file.array(), conflicts: file.array(),
    remotes: z.array(name), refs: ref.array(), stashes: stash.array(),
  }),
});

export const historyRpc = defineRpc({
  name: "git.history",
  input: workspace.extend({
    start: oid.nullable(), offset: z.number().int().min(0).max(10_000_000), after: oid.optional(),
    search: z.string().max(512).optional(),
  }),
  output: z.object({
    commits: commit.array(), more: z.boolean(), next: z.object({ offset: z.number(), after: oid.optional() }),
  }),
});

// An explicit base also supports comparing two arbitrary commits in either direction.
const range = z.object({ hash: oid, base: oid.optional(), stash: z.boolean().optional() });
export const inspectRpc = defineRpc({
  name: "git.inspect",
  input: workspace.extend({ range }),
  output: z.object({
    message: z.string(), author: z.string(), time: z.number(), parents: oid.array(),
    files: file.array(), base: oid.nullable(),
  }),
});

const source = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("history"), range }),
  z.object({ kind: z.enum(["staged", "unstaged", "conflict"]), revision: oid }),
]);

export const patchRpc = defineRpc({
  name: "git.patch",
  input: workspace.extend({ source, path }),
  output: z.object({ text: z.string(), truncated: z.boolean(), binary: z.boolean(), patchId: oid.nullable() }),
});

const action = z.discriminatedUnion("kind", [
  z.object({
    kind: z.enum(["stage", "unstage"]), path: path.optional(),
    hunk: z.object({ index: z.number().int().min(0).max(2500), patchId: oid }).optional(),
  }),
  z.object({ kind: z.literal("commit"), message: z.string().trim().min(1).max(16384).regex(/^[^\0]+$/) }),
  z.object({ kind: z.literal("switch"), branch: name, hash: oid }),
  z.object({ kind: z.literal("branch"), branch: name, hash: oid, track: name.optional() }),
  z.object({ kind: z.literal("merge"), branch: name, hash: oid }),
  z.object({ kind: z.literal("cherryPick"), hash: oid }),
  z.object({ kind: z.literal("stash"), message: z.string().max(512).regex(/^[^\0\r\n]*$/) }),
  z.object({ kind: z.literal("apply"), hash: oid }),
  z.object({ kind: z.enum(["fetch", "pull", "push"]), remote: name }),
]);

export const actionRpc = defineRpc({
  name: "git.action",
  input: workspace.extend({ action, revision: oid }),
  output: z.object({ summary: z.string() }),
});

export type Snapshot = z.infer<typeof snapshotRpc.output>;
export type GitRef = z.infer<typeof ref>;
export type Commit = z.infer<typeof commit>;
export type Change = z.infer<typeof file>;
export type Range = z.infer<typeof range>;
export type Source = z.infer<typeof source>;
export type Action = z.infer<typeof action>;
export type Inspection = z.infer<typeof inspectRpc.output>;
export type Stash = z.infer<typeof stash>;
