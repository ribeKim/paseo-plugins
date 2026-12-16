import { useRpc, useWorkspace, type PluginHostProps, type PluginWorkspacePanelProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { snapshotRpc } from "../shared/git";
import { Confirmation } from "./confirmation";
import { History } from "./history";
import { Inspector } from "./inspector";
import { Branches, Toolbar } from "./navigation";
import { Patch } from "./patch";
import { Repository, RepositoryModal, useRepo } from "./repository";
import { Button, Design, Label, Notice, errorMessage, fill, line, useUI } from "./ui";

function Panels({ readError, picker }: { readError: Error | null; picker?: ReactNode }) {
  const { c, t, compact, divider } = useUI();
  const { page, preview, width, wide, navOpen, setNavOpen, navHidden, dialog,
    pending, failure, setFailure, refresh } = useRepo();
  const navWidth = Math.max(190, Math.min(248, width * 0.17));
  const detailsWidth = Math.max(292, Math.min(395, width * 0.29));
  const showBranches = compact ? page === "branches" && !preview : wide && !navHidden && !preview;
  const showHistory = !preview && (!compact || page === "history");
  const showDetails = !compact || (page === "details" && !preview);
  const error = readError ?? (!dialog && failure);

  return <>
    <Toolbar picker={picker} />
    {pending && <View style={{ height: 2, backgroundColor: c.accent }} />}
    {error && <View style={{ ...line, ...divider, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: c.surface1 }}>
      <Icon name="CircleAlert" size={15} color={c.statusDanger} />
      <Label style={fill} color={c.statusDanger} selectable small lines={5}>{errorMessage(error, t)}</Label>
      <Button label={t(readError ? "refresh" : "close")} small icon={readError ? "RefreshCw" : "X"}
        onPress={() => readError ? refresh() : setFailure(null)} />
    </View>}
    <View style={{ ...fill, flexDirection: "row" }}>
      {showBranches && <View style={compact ? fill : { width: navWidth, borderRightWidth: 1, borderColor: c.border }}>
        <Branches />
      </View>}
      <View style={{ ...fill, display: showHistory ? "flex" : "none" }}>
        <History />
      </View>
      {preview && <Patch key={preview.source.kind + preview.file.path} preview={preview} />}
      {showDetails && <View style={compact ? fill : { width: detailsWidth, borderLeftWidth: 1, borderColor: c.border }}>
        <Inspector />
      </View>}
    </View>
    {navOpen && !compact && !wide && <RepositoryModal title={t("branches")} list onClose={() => setNavOpen(false)}>
      <Branches />
    </RepositoryModal>}
    {dialog && <Confirmation />}
  </>;
}

type GraphProps = PluginHostProps & {
  workspaceId: string;
  setModified?: (modified: boolean) => void;
  picker?: ReactNode;
};

function Workspace({ host, workspaceId, picker, setModified, width }: GraphProps & { width: number }) {
  const { t } = useUI();
  const name = useWorkspace(workspaceId, (workspace) => workspace.name);
  const read = useRpc(snapshotRpc);
  const queryKey = ["git-graph", host.id, workspaceId];
  const status = useQuery({
    queryKey: [...queryKey, "snapshot"], queryFn: () => read({ workspaceId }),
    refetchInterval: (query) => query.state.error ? false : 15_000, retry: false,
  });
  if (!status.data) return <>
    {picker && <View style={{ ...line, padding: 10 }}>{picker}</View>}
    {status.isPending ? <Notice icon="GitGraph" title={t("loading")} detail={name ?? undefined} /> :
      <Notice icon="FolderGit2" title={t("unavailable")} detail={errorMessage(status.error, t)}
        action={<Button primary text={t("retry")} label={t("retry")} onPress={() => void status.refetch()} />} />}
  </>;

  return <Repository workspaceId={workspaceId} setModified={setModified} width={width} state={status.data}
    queryKey={queryKey} refreshing={status.isFetching}>
    <Panels readError={status.error} picker={picker} />
  </Repository>;
}

export function GitPanel(plugin: PluginWorkspacePanelProps) {
  return <GraphSurface {...plugin} setModified={plugin.tab.setModified} />;
}

export function GraphSurface(plugin: GraphProps) {
  const [width, setWidth] = useState(0);
  return <View style={{ ...fill, backgroundColor: plugin.theme.colors.surface0, overflow: "hidden" }}
    onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
    <Design theme={plugin.theme} compact={plugin.layout.compact || width < 710}>
      <Workspace key={JSON.stringify([plugin.host.id, plugin.workspaceId])} {...plugin} width={width} />
    </Design>
  </View>;
}
