import {
  useWorkspace, useWorkspaces, type PluginScreenProps, type PluginSidebarItemProps, type WorkspaceRef,
} from "@getpaseo/plugin/client";
import { FlatList, Icon, Modal, ProjectIcon, SidebarRow } from "@getpaseo/plugin/client/ui";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { GraphSurface } from "./panel";
import { Click, Design, DesignContext, Label, Notice, Search, fill, line, row, useUI } from "./ui";
import { isGitWorkspace, matchesWorkspace, recentFirst, workspaceLabel } from "./workspaces";

export const graphScreenId = "repositories";

// The footer has no active workspace. Remember an explicit choice on this
// client only, separately for each host, and keep the open screen pinned.
const lastWorkspace = new Map<string, string>();

export function GraphSidebarItem({ host, currentScreen, openScreen }: PluginSidebarItemProps) {
  const active = currentScreen?.screenId === graphScreenId;
  return <SidebarRow icon="GitGraph" active={active} onPress={() => {
    const workspaceId = active ? currentScreen.params.workspaceId : lastWorkspace.get(host.id);
    openScreen({ screenId: graphScreenId, params: workspaceId ? { workspaceId } : undefined });
  }} />;
}

function WorkspaceEntry({ item, selected, choose }: {
  item: WorkspaceRef; selected: boolean; choose: (id: string) => void;
}) {
  const { c, divider, compact } = useUI();
  const workspace = useWorkspace(item, (w) => ({
    title: w.title || w.name, project: w.project, name: w.projectDisplayName,
    directory: w.directory, branch: w.branch,
  }));
  if (!workspace) return null;
  const { name, title, project, directory, branch } = workspace;
  const label = workspaceLabel(name, title);
  return <Click label={label + " " + directory} selected={selected} onPress={() => choose(item.id)}
    style={{ ...line, ...divider, paddingHorizontal: 16, paddingVertical: compact ? 14 : 11, gap: 11 }}>
    {project ? <ProjectIcon project={project} size={26} /> : <Icon name="FolderGit2" color={c.foregroundMuted} size={22} />}
    <View style={{ ...fill, gap: 4 }}>
      <View style={line}>
        <Label style={fill} bold>{label}</Label>
        {!!branch && <View style={{ ...row, gap: 4, maxWidth: "41%" }}>
          <Icon name="GitBranch" size={13} color={c.foregroundMuted} />
          <Label muted small>{branch}</Label>
        </View>}
      </View>
      <Label muted small style={{ writingDirection: "ltr" }}>{directory}</Label>
    </View>
    <Icon name={selected ? "Check" : "ChevronRight"} size={16} color={selected ? c.statusSuccess : c.foregroundMuted} />
  </Click>;
}

function WorkspaceList({ hostId, selected, choose, short }: {
  hostId: string; selected?: string; choose: (id: string) => void; short?: boolean;
}) {
  const { t, divider } = useUI();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const items = useWorkspaces({
    hosts: [hostId], where: (workspace) => matchesWorkspace(workspace, needle), orderBy: recentFirst,
  });
  const entry = (item: WorkspaceRef) =>
    <WorkspaceEntry key={item.key} item={item} selected={item.id === selected} choose={choose} />;
  return <View style={short ? undefined : fill}>
    <View style={{ ...row, ...divider, padding: 12 }}>
      <Search value={query} set={setQuery} placeholder={t("findWorkspace")} />
    </View>
    {!items.length ? <Label muted style={{ padding: 20, textAlign: "center" }}>{t("noResults")}</Label>
      : short ? items.map(entry)
      : <FlatList style={fill} data={items} keyExtractor={(item) => item.key} keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => entry(item)} />}
  </View>;
}

function WorkspacePicker({ workspace, choose, short }: {
  workspace: WorkspaceRef; choose: (id: string) => void; short: boolean;
}) {
  const design = useUI();
  const { t, c, compact } = design;
  const [open, setOpen] = useState(false);
  const info = useWorkspace(workspace, (w) => ({ title: w.title || w.name, project: w.projectDisplayName }));
  if (!info) return null;
  const label = workspaceLabel(info.project, info.title);
  return <>
    <Click label={t("switchWorkspace") + " " + label} onPress={() => setOpen(true)}
      style={{ ...line, flexShrink: 1, minHeight: compact ? 38 : 34, paddingHorizontal: 8,
        borderColor: c.border, borderWidth: 1, backgroundColor: c.surface0, borderRadius: 6 }}>
      <Icon name="FolderGit2" color={c.foregroundMuted} size={16} />
      <Label bold small={compact}>{label}</Label>
      <Icon name="ChevronDown" color={c.foregroundMuted} size={13} />
    </Click>
    {open && <Modal open title={t("selectWorkspace")} onOpenChange={setOpen}>
      <Modal.Content scrollable={short} contentContainerStyle={{ padding: 0, gap: 0 }}>
        <DesignContext.Provider value={design}>
          <WorkspaceList hostId={workspace.hostId} selected={workspace.id} short={short} choose={(id) => {
            setOpen(false);
            if (id !== workspace.id) choose(id);
          }} />
        </DesignContext.Provider>
      </Modal.Content>
    </Modal>}
  </>;
}

function WorkspaceMissing({ hostId, empty, choose }: {
  hostId: string; empty: boolean; choose: (id: string) => void;
}) {
  const { t, c } = useUI();
  return <View style={{ ...fill, backgroundColor: c.surface0 }}>
    {empty ? <Notice icon="FolderGit2" title={t("noWorkspaces")} detail={t("addWorkspace")} /> :
      <View style={{ ...fill, width: "100%", maxWidth: 620, alignSelf: "center" }}>
        <Label muted lines={0} style={{ padding: 16 }}>{t("workspaceGone")}</Label>
        <WorkspaceList hostId={hostId} choose={choose} />
      </View>}
  </View>;
}

function HostGraph({ host, theme, layout, params, openScreen }: PluginScreenProps) {
  const items = useWorkspaces({ hosts: [host.id], where: isGitWorkspace, orderBy: recentFirst });
  const [initial, setInitial] = useState<string>();
  const id = params.workspaceId || initial || items[0]?.id;
  const workspace = items.find((item) => item.id === id);
  useEffect(() => {
    if (!workspace) return;
    lastWorkspace.set(host.id, workspace.id);
    if (!params.workspaceId && !initial) setInitial(workspace.id);
  }, [host.id, workspace, params.workspaceId, initial]);

  const choose = (workspaceId: string) => openScreen({ screenId: graphScreenId, params: { workspaceId } });
  if (!workspace) return <Design theme={theme} compact={layout.compact}>
    <WorkspaceMissing hostId={host.id} empty={!items.length} choose={choose} />
  </Design>;
  return <GraphSurface theme={theme} layout={layout} host={host} workspaceId={workspace.id}
    picker={<WorkspacePicker workspace={workspace} choose={choose} short={items.length <= 7} />} />;
}

export function GraphScreen(props: PluginScreenProps) {
  return <HostGraph key={props.host.id} {...props} />;
}
