import { useComposer, useSettings, useTranslation } from "@getpaseo/plugin/client";
import { Action, Select } from "@getpaseo/plugin/client/ui";
import { modes, preferences } from "../shared/modes";
import { messages } from "./messages";
import { selectedMode, selectMode } from "./selection";

const icons = {
  agent: "SlidersHorizontal",
  plan: "ListTodo",
  debug: "Bug",
  multitask: "GitFork",
  ask: "MessageCircle",
  conflict: "TriangleAlert",
};

export function ModePicker({ openSettings }: { openSettings: () => void }) {
  const composer = useComposer();
  const settings = useSettings(preferences);
  const { t, locale } = useTranslation(messages);
  if (settings.status !== "ready") {
    const loading = settings.status === "loading";
    return (
      <Action
        title={t(loading ? "loading" : "unavailable")}
        disabled={loading}
        icon={loading ? icons.agent : icons.conflict}
        onPress={openSettings}
      />
    );
  }

  const selected = selectedMode(composer);
  const native =
    composer.agent.provider === "codex" &&
    (settings.values.nativePlan || composer.agent.options.plan_mode === true);
  const options = (["agent", ...modes] as const).map((value) => ({
    value,
    label: t(value),
    description: t(value === "plan" && native ? "hints.native" : `hints.${value}`),
  }));
  return (
    <Select
      title={t(selected === "conflict" ? "conflict" : "title")}
      icon={icons[selected]}
      value={selected}
      options={[...options, { value: "settings" as const, label: t("configure") }]}
      onValueChange={async ({ value }) => {
        if (value === "settings") return openSettings();
        if (value === "conflict") return;
        await selectMode(composer, value, settings.values, locale);
        await composer.focus();
      }}
    />
  );
}
