import type { PluginServerContext } from "@getpaseo/plugin/server";
import { actionRpc, historyRpc, inspectRpc, patchRpc, snapshotRpc } from "./shared/git";
import { workspaceRoot } from "./server/git";
import { perform } from "./server/actions";
import { snapshot } from "./server/status";
import { history, inspect, patch } from "./server/history";

export default function contribute(server: PluginServerContext) {
  server.handle(snapshotRpc, async ({ workspaceId }, ctx) => snapshot(await workspaceRoot(workspaceId, ctx)));
  server.handle(historyRpc, async (input, ctx) => history(await workspaceRoot(input.workspaceId, ctx), input));
  server.handle(inspectRpc, async ({ workspaceId, range }, ctx) => inspect(await workspaceRoot(workspaceId, ctx), range));
  server.handle(patchRpc, async (input, ctx) => patch(await workspaceRoot(input.workspaceId, ctx), input));
  server.handle(actionRpc, async ({ workspaceId, revision, action }, ctx) =>
    perform(await workspaceRoot(workspaceId, ctx), revision, action),
  );
  return () => {};
}
