import { TextInput } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { View } from "react-native";
import { tracking } from "../shared/actions";
import { RepositoryModal, useRepo } from "./repository";
import { Button, Click, Label, errorMessage, line, useUI } from "./ui";

export function Confirmation() {
  const { dialog, setDialog, failure, setFailure, pending, submit } = useRepo();
  const { c, base, t } = useUI();
  const [value, setValue] = useState(() => dialog?.action.kind === "branch" ? dialog.action.branch : "");
  const [target, setTarget] = useState(() => dialog && "remote" in dialog.action ? dialog.action.remote : "");
  if (!dialog) return null;
  const { action, state } = dialog;
  const { destination, remote } = tracking(state);
  const branch = state.branch ?? t("detachedLabel");
  const title = action.kind === "branch" ? t(action.track ? "track" : "create") : t(action.kind);
  const line1 = action.kind === "branch" ? t("confirmBranch")
    : action.kind === "switch" ? t("confirmSwitch")
    : action.kind === "merge" ? t("confirmMerge", { branch })
    : action.kind === "cherryPick" ? t("confirmCherry", { branch })
    : action.kind === "stash" ? t("confirmStash")
    : action.kind === "apply" ? t("confirmApply")
    : action.kind === "pull" ? t("confirmPull", { branch })
    : action.kind === "fetch" ? t("confirmFetch") : t("confirmPush", { branch });
  const reference = action.kind === "branch" ? (action.track ?? action.hash.slice(0, 12))
    : action.kind === "switch" || action.kind === "merge" ? action.branch + "  ·  " + action.hash.slice(0, 8)
    : action.kind === "apply" ? state.stashes.find((entry) => entry.hash === action.hash)?.subject
    : action.kind === "cherryPick" ? action.hash.slice(0, 12)
    : action.kind === "fetch" ? target
    : action.kind === "pull" || action.kind === "push" ? target + "/" + destination : branch;
  const canChoose = (action.kind === "fetch" || (action.kind === "push" && !remote)) && state.remotes.length > 1;
  const field = action.kind === "branch" ? t("newName") : t("stashName");

  function close() {
    if (!pending) { setDialog(null); setFailure(null); }
  }
  function confirm() {
    const adjusted = action.kind === "branch" ? { ...action, branch: value.trim() }
      : action.kind === "stash" ? { ...action, message: value.trim() }
      : "remote" in action ? { ...action, remote: target } : action;
    submit({ state, action: adjusted });
  }
  return <RepositoryModal title={title} onClose={close}>
      <Label lines={0} style={{ lineHeight: Math.round(base * 1.55) }}>{line1}</Label>
      {canChoose && <View style={{ gap: 7 }}>
        <Label small muted>{t("remoteName")}</Label>
        {state.remotes.map((name) => <Click key={name} label={name} selected={name === target}
          onPress={() => setTarget(name)} disabled={pending} style={{ borderRadius: 6, padding: 10, borderWidth: 1, borderColor: c.border }}>
          <Label code bold={name === target}>{name}</Label>
        </Click>)}
      </View>}
      {!!reference && <View style={{ backgroundColor: c.surface2, borderRadius: 7, padding: 12, gap: 4 }}>
        <Label muted small>{t(action.kind === "branch" || action.kind === "cherryPick" || action.kind === "pull" || action.kind === "merge" ? "source" : "destination")}</Label>
        <Label code lines={0} selectable>{reference}</Label>
        {action.kind === "push" && !remote && <Label muted small lines={0}>{t("publish")}</Label>}
      </View>}
      {(action.kind === "branch" || action.kind === "stash") &&
        <TextInput value={value} onChangeText={setValue} autoCapitalize="none" autoCorrect={false} editable={!pending}
          accessibilityLabel={field} placeholder={field} autoFocus placeholderTextColor={c.foregroundMuted}
          maxLength={512} style={{ color: c.foreground, borderWidth: 1, borderColor: c.border, fontSize: base,
            backgroundColor: c.surface0, minHeight: 42, paddingHorizontal: 12, borderRadius: 7 }} />}
      {!!failure && <Label color={c.statusDanger} lines={0} selectable>{errorMessage(failure, t)}</Label>}
      <View style={{ ...line, justifyContent: "flex-end" }}>
        <Button label={t("cancel")} text={t("cancel")} disabled={pending} onPress={close} />
        <Button label={title} text={pending ? title + "…" : title} primary
          disabled={pending || (action.kind === "branch" && !value.trim())} onPress={confirm} />
      </View>
  </RepositoryModal>;
}
