import { FlatList, Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { GitRef, Stash } from "../shared/git";
import { workingId } from "../shared/graph";
import { RepositoryModal, useRepo, type Page } from "./repository";
import { Button, Click, Count, Label, Search, fill, line, row, useUI } from "./ui";

type Group = GitRef["kind"] | "stashes";
type Entry = { key: string } & (
  { group: Group; count: number } | { ref: GitRef } | { stash: Stash }
);

export function Branches({ checkout }: { checkout?: () => void }) {
  const { c, compact, divider, t } = useUI();
  const { state, filter, range, browse, select, request } = useRepo();
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<Partial<Record<Group, boolean>>>({});
  const needle = query.toLowerCase().trim();
  const entries: Entry[] = [];
  for (const group of ["local", "remote", "tag", "stashes"] as const) {
    if (checkout && group !== "local" && group !== "remote") continue;
    const children = group === "stashes"
      ? state.stashes.filter((stash) => (stash.label + " " + stash.subject).toLowerCase().includes(needle))
        .map((stash) => ({ key: stash.label, stash }))
      : state.refs.filter((ref) => ref.kind === group && ref.name.toLowerCase().includes(needle))
        .sort((a, b) => Number(b.kind === "local" && b.name === state.branch) - Number(a.kind === "local" && a.name === state.branch))
        .map((ref) => ({ key: group + ref.name, ref }));
    if (!children.length && needle) continue;
    entries.push({ key: group, group, count: children.length });
    if (!closed[group] || needle) entries.push(...children);
  }
  const itemHeight = compact ? 42 : 33;

  function render({ item }: { item: Entry }) {
    if ("group" in item) {
      const { group, count } = item;
      const collapsed = closed[group] && !needle;
      return <Click label={t(group)} onPress={() => setClosed({ ...closed, [group]: !closed[group] })}
        style={{ ...line, paddingHorizontal: 10, height: itemHeight + 4, marginTop: 3, borderTopWidth: 1, borderColor: c.border }}>
        <Icon name={collapsed ? "ChevronRight" : "ChevronDown"} color={c.foregroundMuted} size={14} />
        <Label style={fill} bold small>{t(group)}</Label>
        <Count value={count} />
      </Click>;
    }
    if ("stash" in item) {
      const { stash } = item;
      return <Click label={stash.label + " " + stash.subject} selected={!!range?.stash && range.hash === stash.hash}
        onPress={() => select({ hash: stash.hash, stash: true })}
        style={{ ...line, paddingHorizontal: 14, minHeight: itemHeight + 14 }}>
        <Icon name="Archive" size={14} color={c.foregroundMuted} />
        <View style={fill}>
          <Label small>{stash.label}</Label>
          <Label muted small>{stash.subject}</Label>
        </View>
      </Click>;
    }
    const { ref } = item;
    const current = ref.kind === "local" && ref.name === state.branch;
    const selected = filter?.kind === ref.kind && filter.name === ref.name;
    const icon = ref.kind === "remote" ? "Cloud" : ref.kind === "tag" ? "Tag" : "GitBranch";
    const ink = current ? c.statusSuccess : ref.kind === "tag" ? c.statusWarning : c.foregroundMuted;
    function choose() {
      if (!checkout) return browse(ref);
      checkout();
      if (current) return;
      if (ref.kind === "local") request({ kind: "switch", branch: ref.name, hash: ref.hash });
      else request({ kind: "branch", branch: ref.name.replace(/^[^/]+\//, ""), hash: ref.hash, track: ref.name });
    }
    return <Click label={ref.name} selected={checkout ? current : selected} onPress={choose}
      style={{ ...line, height: itemHeight, paddingLeft: 20, paddingRight: 11 }}>
      <Icon name={icon} size={14} color={ink} />
      <Label style={fill} small={!compact} bold={current || selected}>{ref.name}</Label>
      {checkout && <Label muted code small>{ref.hash.slice(0, 7)}</Label>}
      {current && <Icon name="Check" size={14} color={ink} />}
    </Click>;
  }

  return <View style={{ ...fill, backgroundColor: c.surface1 }}>
    <View style={{ ...row, ...divider, minHeight: compact ? 55 : 49, paddingHorizontal: 10 }}>
      <Search value={query} set={setQuery} placeholder={t(checkout ? "findBranch" : "searchRefs")} />
    </View>
    {!checkout && <View style={{ ...line, marginTop: 5, paddingHorizontal: 7 }}>
      <Click label={t("all")} onPress={() => browse(null)} selected={!filter && !range?.stash}
        style={{ ...line, height: itemHeight, paddingHorizontal: 8, borderRadius: 5, flex: 1 }}>
        <Icon name="GitGraph" color={c.foreground} size={15} />
        <Label bold small={!compact}>{t("all")}</Label>
      </Click>
      <Button label={t("create")} icon="Plus" small disabled={!state.head}
        onPress={() => request({ kind: "branch", branch: "", hash: state.head! })} />
    </View>}
    <FlatList style={fill} data={entries} keyExtractor={(item) => item.key} renderItem={render}
      ListEmptyComponent={<Label muted small style={{ padding: 16 }}>{t("noResults")}</Label>} />
  </View>;
}

export function Toolbar({ picker }: { picker?: ReactNode }) {
  const { c, t, divider, compact } = useUI();
  const { state, dirty, range, select, toggleNav, request, refresh, refreshing, pending,
    width, defaultRemote, page, setPage, setPreview, preview } = useRepo();
  const branch = state.branch ?? state.head?.slice(0, 8) ?? t("detachedLabel");
  const roomy = width >= 900;
  const tiny = width < 485;
  const [menu, setMenu] = useState<"more" | "switch" | null>(null);
  function tool(kind: "fetch" | "pull" | "push" | "branch" | "stash", icon: string, amount = 0, inMenu = false) {
    const label = t(kind);
    const count = amount ? " " + amount : "";
    const text = inMenu ? (kind === "branch" ? t("create") : label + count) : roomy ? label + count : amount ? String(amount) : undefined;
    return <Button label={kind === "branch" ? t("create") : label + count} text={text} icon={icon}
      disabled={pending || (kind === "branch" && !state.head) || (kind === "stash" && !dirty)}
      onPress={() => {
        setMenu(null);
        if (kind === "branch") request({ kind, branch: "", hash: state.head! });
        else if (kind === "stash") request({ kind, message: "" });
        else request({ kind, remote: defaultRemote });
      }} />;
  }

  function tab(id: Page, label: string, icon: string) {
    const active = page === id && !preview;
    return <Click label={label} selected={active} onPress={() => { setPreview(null); setPage(id); }}
      style={{ ...line, flex: 1, height: 37, justifyContent: "center", borderBottomWidth: 2, borderColor: active ? c.accent : c.surface0 }}>
      <Icon name={icon} size={14} color={active ? c.foreground : c.foregroundMuted} />
      <Label bold={active} small muted={!active}>{label}</Label>
    </Click>;
  }

  return <>
    {picker && tiny && <View style={{ ...line, ...divider, paddingHorizontal: 8, minHeight: 43 }}>{picker}</View>}
    <View style={{ ...row, ...divider, gap: tiny ? 2 : 8, paddingHorizontal: tiny ? 5 : 10,
      minHeight: compact ? 50 : 52, backgroundColor: c.surface1 }}>
      {!compact && <Button icon="PanelLeft" label={t("showRefs")} onPress={toggleNav} />}
      {picker && !tiny && <View style={{ ...row, maxWidth: roomy ? "23%" : "26%" }}>{picker}</View>}
      {!picker && roomy && <View style={{ ...line, maxWidth: "17%" }}>
        <Icon name="FolderGit2" size={17} color={c.foregroundMuted} />
        <Label bold>{state.repository}</Label>
        <Icon name="ChevronRight" color={c.foregroundMuted} size={13} />
      </View>}
      <Click label={t("current") + " " + branch} onPress={() => setMenu("switch")}
        style={{ ...row, gap: 5, borderRadius: 6, paddingHorizontal: 6, height: 34, maxWidth: tiny ? "38%" : "22%", flexShrink: 1 }}>
        <Icon name="GitBranch" color={c.statusSuccess} size={16} />
        <Label bold small={compact}>{branch}</Label>
        <Icon name="ChevronsUpDown" size={13} color={c.foregroundMuted} />
      </Click>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1, minWidth: 0 }}
        contentContainerStyle={{ ...row, paddingHorizontal: tiny ? 0 : 6, gap: roomy ? 3 : 0 }}>
        {!tiny && tool("fetch", "CloudDownload")}
        {tool("pull", "ArrowDownToLine", state.behind)}
        {tool("push", "ArrowUpFromLine", state.ahead)}
        {!tiny && <View style={{ width: 1, backgroundColor: c.border, height: 19, marginHorizontal: 5 }} />}
        {!tiny && tool("branch", "GitBranchPlus")}
        {!tiny && tool("stash", "Archive")}
      </ScrollView>
      {tiny && <Button label={t("more")} icon="Ellipsis" onPress={() => setMenu("more")} />}
      <Click label={t("edit")} onPress={() => select(workingId)} selected={!range && !preview && (!compact || page === "details")}
        style={{ ...row, gap: 6, paddingHorizontal: tiny ? 6 : 9, height: 32, borderWidth: 1, borderColor: c.border, borderRadius: 6 }}>
        <Icon name={dirty ? "Files" : "CircleCheck"} size={15} color={dirty ? c.statusWarning : c.statusSuccess} />
        {roomy && <Label small bold>{t("changes")}</Label>}
        <Label small bold>{dirty}</Label>
      </Click>
      <Button icon="RefreshCw" label={t("refresh")} onPress={refresh} disabled={refreshing || pending} />
    </View>
    {compact && !preview && <View style={{ ...row, ...divider }}>
      {tab("branches", t("branches"), "GitBranch")}
      {tab("history", t("history"), "GitGraph")}
      {tab("details", range ? t("details") : t("changes"), range ? "GitCommitHorizontal" : "Files")}
    </View>}
    {menu === "switch" && <RepositoryModal title={t("checkout")} list onClose={() => setMenu(null)}>
      <Branches checkout={() => setMenu(null)} />
    </RepositoryModal>}
    {menu === "more" && <RepositoryModal title={t("more")} onClose={() => setMenu(null)}>
      {tool("branch", "GitBranchPlus", 0, true)}
      {tool("stash", "Archive", 0, true)}
      {tool("fetch", "CloudDownload", 0, true)}
      {tool("pull", "ArrowDownToLine", state.behind, true)}
      {tool("push", "ArrowUpFromLine", state.ahead, true)}
    </RepositoryModal>}
  </>;
}
