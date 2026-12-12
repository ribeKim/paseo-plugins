import type { PluginServerContext } from "@getpaseo/plugin/server";
import { labels, modeItem, modes, preferences, searchModes } from "./shared/modes";

export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(preferences);
  server.handle(searchModes, async ({ query }) => {
    const current = await settings.read();
    if (current.status !== "ready") throw new Error(current.error);
    const term = query.trim().toLowerCase();
    return {
      items: modes
        .filter((mode) => mode.startsWith(term) || labels.ko[mode].includes(term))
        .map((mode) => modeItem(mode, current.values)),
    };
  });
  return () => {};
}
