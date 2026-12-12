import type { PluginComposer } from "@getpaseo/plugin/client";
import { modeItem, modes, sourceId, type Mode, type Preferences } from "../shared/modes";

export type Choice = "agent" | Mode;
type Composer = Pick<
  PluginComposer,
  "agent" | "attachments" | "setOptions" | "addAttachment" | "removeAttachment"
>;

function modeAttachments(composer: Composer) {
  return composer.attachments.filter((entry) => entry.sourceId === sourceId);
}

function nativePlanOn(composer: Composer) {
  return composer.agent.provider === "codex" && composer.agent.options.plan_mode === true;
}

export function selectedMode(composer: Composer): Choice | "conflict" {
  const items = modeAttachments(composer);
  const attached = modes.find((mode) => mode === items[0]?.item.id);
  if (items.length > 1 || (nativePlanOn(composer) && attached && attached !== "plan")) {
    return "conflict";
  }
  return attached ?? (nativePlanOn(composer) ? "plan" : "agent");
}

export async function selectMode(
  composer: Composer,
  choice: Choice,
  settings: Preferences,
  locale: string,
) {
  const wasPlanning = nativePlanOn(composer);
  const usePlan =
    composer.agent.provider === "codex" &&
    choice === "plan" &&
    (settings.nativePlan || wasPlanning);
  // A rejected provider change must leave the existing selection intact.
  if (usePlan !== wasPlanning) await composer.setOptions({ plan_mode: usePlan });

  for (const entry of modeAttachments(composer)) {
    composer.removeAttachment({ sourceId, itemId: entry.item.id });
  }
  // Native Plan already supplies the workflow. Attach only if there is a custom note.
  if (choice !== "agent" && (!usePlan || settings[choice].trim())) {
    composer.addAttachment({ sourceId, item: modeItem(choice, settings, locale) });
  }
}
