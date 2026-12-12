import { defineAttachmentSource } from "@getpaseo/plugin";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { ModePicker } from "./client/mode-picker";
import { messages } from "./client/messages";
import { ModeSettings } from "./client/settings";
import { searchModes, sourceId } from "./shared/modes";

export default function contribute(client: PluginClientContext) {
  const title = messages.message("title");
  client.addAttachmentSource(
    defineAttachmentSource({
      id: sourceId,
      title,
      icon: "ListChecks",
      pickerTitle: messages.message("picker"),
      searchPlaceholder: messages.message("search"),
      search: searchModes,
    }),
  );
  client.addSettingsScreen({ id: "modes", title, icon: "ListChecks", Component: ModeSettings });
  client.addComposerItem({
    id: "work-mode",
    Component: () => <ModePicker openSettings={() => client.openSettings("modes")} />,
  });
  return () => {};
}
