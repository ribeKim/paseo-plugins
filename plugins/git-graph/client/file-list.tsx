import { Icon } from "@getpaseo/plugin/client/ui";
import { View } from "react-native";
import type { Source } from "../shared/git";
import type { ChangeEntry } from "./file-tree";
import { useRepo } from "./repository";
import { Button, Click, Label, fill, line, mix, row, useUI } from "./ui";

export function FileViewControls({ folders, iconsOnly }: { folders: string[]; iconsOnly?: boolean }) {
  const { t, c, compact } = useUI();
  const { fileView, setFileView, fold, collapsedFolders } = useRepo();
  const expand = folders.some((key) => collapsedFolders.has(key));
  return <View style={{ ...row, gap: 4 }}>
    {fileView === "tree" && folders.length > 0 && <Button small
      label={t(expand ? "expandFolders" : "collapseFolders")}
      icon={expand ? "ChevronsUpDown" : "ChevronsDownUp"} onPress={() => fold(folders)} />}
    <View style={{ ...row, borderRadius: 7, padding: 2, backgroundColor: c.surface2 }}>
      {(["list", "tree"] as const).map((mode) => {
        const active = mode === fileView;
        const label = t(mode === "list" ? "listView" : "treeView");
        return <Click key={mode} label={label} selected={active} onPress={() => setFileView(mode)}
          style={{ ...row, gap: 4, justifyContent: "center", minHeight: compact ? 32 : 25,
            borderWidth: 1, borderColor: active ? mix(c.accent, c.surface0, 0.6) : c.surface2,
            paddingHorizontal: iconsOnly ? 5 : 7, borderRadius: 5, minWidth: compact ? 32 : 28 }}>
          <Icon name={mode === "list" ? "List" : "FolderTree"} color={active ? c.foreground : c.foregroundMuted} size={14} />
          {!iconsOnly && <Label small bold={active} muted={!active}>{label}</Label>}
        </Click>;
      })}
    </View>
  </View>;
}

const indent = 14;

function Guides({ depth }: { depth: number }) {
  const { c } = useUI();
  return <>{Array.from({ length: depth }, (_, i) =>
    <View key={i} pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, width: 1,
      left: 17 + i * indent, backgroundColor: c.border }} />)}</>;
}

export function ChangeRow({ entry, source }: { entry: ChangeEntry; source: Source }) {
  const { t, c, compact, sm, shade } = useUI();
  const { preview, setPreview, pending, request, state, collapsedFolders, fold, fileView } = useRepo();
  // Reserve room for the basename and stage action on deeply nested paths.
  const depth = Math.min(entry.depth, 7);
  const inset = depth * indent;
  const tree = fileView === "tree";
  if (entry.kind === "folder") {
    const collapsed = collapsedFolders.has(entry.key);
    const section = source.kind === "history" ? t("files") : t(source.kind);
    const label = t(collapsed ? "expandFolder" : "collapseFolder") + " " + section + " " + entry.path;
    const containsPreview = preview?.source.kind === source.kind && preview.file.path.startsWith(entry.path + "/");
    return <Click label={label} expanded={!collapsed} onPress={() => fold([entry.key])}
      style={{ ...row, gap: 6, paddingLeft: 10 + inset, paddingRight: 14, minHeight: compact ? 42 : 32 }}>
      <Guides depth={depth} />
      <Icon name={collapsed ? "ChevronRight" : "ChevronDown"} size={14} color={c.foregroundMuted} />
      <Icon name={collapsed ? "Folder" : "FolderOpen"} color={containsPreview ? c.accent : c.foregroundMuted} size={15} />
      <Label bold small={!compact}>{entry.name}</Label>
      <Label muted small style={{ fontVariant: ["tabular-nums"], flexShrink: 0 }}>{entry.count}</Label>
    </Click>;
  }

  const { file } = entry;
  const { path, status } = file;
  const i = path.lastIndexOf("/");
  const label = status === "M" ? t("modified") : status === "A" ? t("added") : status === "D" ? t("deleted")
    : status === "?" ? t("untracked") : status === "R" ? t("renamed") : t("changed");
  const color = source.kind === "conflict" || status === "D" ? c.statusDanger
    : "A?".includes(status) ? c.statusSuccess : c.statusWarning;
  const toggle = source.kind === "staged" ? "unstage" : "stage";
  const active = preview?.file.path === path && preview.source.kind === source.kind;
  const grouped = file.previous ? file.previous + " → " + path : path.slice(0, i);
  return <View style={{ ...row, paddingLeft: tree ? 19 + inset : 6, paddingRight: 6, minHeight: compact ? 47 : tree ? 32 : 37, gap: 2,
    backgroundColor: active ? shade : undefined }}>
    {tree && <Guides depth={depth} />}
    <Click label={t("diff") + " " + label + " " + path} selected={active}
      onPress={() => setPreview({ file, source })}
      style={{ ...line, ...fill, alignSelf: "stretch", paddingHorizontal: 6, paddingVertical: 6, borderRadius: 5 }}>
      <View style={{ backgroundColor: mix(color, c.surface1, 0.14), minWidth: 19, height: 19, borderRadius: 4,
        alignItems: "center", justifyContent: "center", paddingHorizontal: 3 }}>
        <Label bold code color={mix(color, c.foreground, 0.8)} style={{ fontSize: Math.max(10, sm - 1) }}>{status}</Label>
      </View>
      <View style={fill}>
        <Label small={!compact}>{path.slice(i + 1)}</Label>
        {((!tree && i >= 0) || !!file.previous) &&
          <Label small muted style={{ fontSize: Math.max(10, sm - 1) }}>{grouped}</Label>}
      </View>
      {file.added != null && file.added > 0 && <Label small code color={c.statusSuccess}>+{file.added}</Label>}
      {file.removed != null && file.removed > 0 && <Label small code color={c.statusDanger}>−{file.removed}</Label>}
      {file.added === null && <Label small muted>{t("binary")}</Label>}
    </Click>
    {(source.kind === "staged" || source.kind === "unstaged") &&
      <Button icon={toggle === "stage" ? "Plus" : "Minus"} label={t(toggle) + " " + path} small
        disabled={pending || !!state.operation || !!state.conflicts.length} onPress={() => request({ kind: toggle, path })} />}
  </View>;
}
