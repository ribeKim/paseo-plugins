import { type PluginSurfaceProps, useSettings, useTranslation } from "@getpaseo/plugin/client";
import {
  SettingsAction,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  SettingsSelect,
  SettingsSwitch,
  TextInput,
} from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Text, View } from "react-native";
import { modes, preferences, workerCounts, type Preferences } from "../shared/modes";
import { messages } from "./messages";

type Draft = { values: Preferences; revision: string };

export function ModeSettings({ theme, layout }: PluginSurfaceProps) {
  const settings = useSettings(preferences);
  const { t } = useTranslation(messages);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState(false);
  if (settings.status !== "ready") {
    const invalid = settings.status === "invalid";
    return (
      <SettingsSection title={t("title")}>
        <SettingsCard>
          {settings.status === "loading" ? (
            <SettingsRow label={t("loading")} />
          ) : (
            <SettingsAction
              label={t("unavailable")}
              error={settings.saveError ?? settings.error}
              disabled={settings.saving}
              actionLabel={t(invalid ? "reset" : "retry")}
              onPress={() => void (invalid ? settings.reset() : settings.reload())}
            />
          )}
        </SettingsCard>
      </SettingsSection>
    );
  }

  // Hold the original revision while editing so another device's save cannot be overwritten.
  const values = draft?.values ?? settings.values;
  function edit(patch: Partial<Preferences>) {
    if (settings.status !== "ready") return;
    setDraft((previous) => ({
      values: { ...(previous?.values ?? settings.values), ...patch },
      revision: previous?.revision ?? settings.revision,
    }));
    setSaved(false);
  }

  return (
    <View style={{ gap: layout.compact ? 12 : 20 }}>
      <SettingsSection title={t("title")}>
        <SettingsCard>
          <SettingsSwitch
            label={t("native")}
            hint={t("nativeHint")}
            value={values.nativePlan}
            disabled={settings.saving}
            onValueChange={(nativePlan) => edit({ nativePlan })}
          />
          <SettingsSelect
            label={t("workers")}
            hint={t("workersHint")}
            value={values.parallelism}
            disabled={settings.saving}
            options={workerCounts.map((value) => ({ value, label: value }))}
            onValueChange={(parallelism) => edit({ parallelism })}
          />
        </SettingsCard>
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.sm ?? 13 }}>
          {t("limit")}
        </Text>
      </SettingsSection>
      <SettingsSection title={t("notes")}>
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.sm ?? 13 }}>
          {t("noteHint")}
        </Text>
        <SettingsCard>
          {modes.map((mode) => (
            <View key={mode} style={{ padding: layout.compact ? 12 : 16, gap: 6 }}>
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.base ?? 14,
                  fontWeight: "600",
                }}
              >
                {t(mode)}
              </Text>
              <TextInput
                accessibilityLabel={t(mode)}
                multiline
                editable={!settings.saving}
                maxLength={1000}
                placeholder={t("placeholder")}
                placeholderTextColor={theme.colors.foregroundMuted}
                value={values[mode]}
                onChangeText={(value) => edit({ [mode]: value })}
                style={{
                  fontSize: theme.fontSize?.base ?? 14,
                  color: theme.colors.foreground,
                  backgroundColor: theme.colors.surface0,
                  borderColor: theme.colors.border,
                  borderWidth: 1,
                  borderRadius: 8,
                  padding: 10,
                  minHeight: 64,
                  textAlignVertical: "top",
                }}
              />
            </View>
          ))}
        </SettingsCard>
        <SettingsCard>
          <SettingsAction
            label={t(draft ? "unsaved" : saved ? "saved" : "notes")}
            actionLabel={t("save")}
            disabled={!draft || settings.saving}
            error={settings.saveError}
            onPress={async () => {
              if (draft && (await settings.save(draft.values, draft.revision))) {
                setDraft(null);
                setSaved(true);
              }
            }}
          />
          {draft && (
            <SettingsAction
              label={t("discard")}
              actionLabel={t("retry")}
              disabled={settings.saving}
              onPress={() => {
                setDraft(null);
                void settings.reload();
              }}
            />
          )}
        </SettingsCard>
      </SettingsSection>
    </View>
  );
}
