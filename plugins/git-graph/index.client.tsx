import type { PluginClientContext } from "@getpaseo/plugin/client";
import { GitPanel } from "./client/panel";
import { messages } from "./client/messages";

export default function contribute(client: PluginClientContext) {
  const icon = "GitGraph";
  client.addWorkspacePanel({
    id: "graph", title: messages.message("title"), icon, Component: GitPanel,
    locations: ["workspace", "explorer"], minWidth: 360,
  });
  client.addCommandCenterItem({
    id: "open", title: messages.message("open"), icon, context: "workspace",
    keywords: ["git graph", "history", "commit", "branch", "diff", "깃", "커밋", "브랜치"],
    onSelect({ workspaceLayout }) { workspaceLayout.open({ panelId: "graph" }); },
  });
  for (const [action, combo, title] of [
    ["find", "Mod+F", "search"], ["next", "J", "next"], ["previous", "K", "previous"],
    ["back", "Escape", "back"],
  ] as const) {
    client.addAction({ id: action, title: messages.message(title), context: "workspace" });
    client.addKeybinding({ action, combo, when: { scope: "graph" } });
  }
  return () => {};
}
