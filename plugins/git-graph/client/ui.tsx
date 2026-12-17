import { useTranslation, type PluginHostProps } from "@getpaseo/plugin/client";
import { Icon, TextInput } from "@getpaseo/plugin/client/ui";
import { createContext, useContext, useMemo, useState, type ReactNode, type Ref } from "react";
import { Platform, Pressable, Text, View, type StyleProp, type TextInput as NativeInput, type TextStyle, type ViewStyle } from "react-native";
import { messages } from "./messages";

type Theme = PluginHostProps["theme"];

export const mono = Platform.select({ ios: "Menlo", android: "monospace", default: "Menlo, Consolas, monospace" });
export const fill: ViewStyle = { flex: 1, minHeight: 0, minWidth: 0 };
export const row: ViewStyle = { flexDirection: "row", alignItems: "center" };
export const line: ViewStyle = { ...row, gap: 7 };

function rgb(color: string) {
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
  if (hex) {
    const code = hex.length === 3 ? [...hex].map((x) => x + x).join("") : hex;
    return [0, 2, 4].map((i) => parseInt(code.slice(i, i + 2), 16));
  }
  return color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/)?.slice(1, 4).map(Number);
}

// Composite before painting so the same lane and tint work in light and dark themes.
export function mix(ink: string, paper: string, amount: number) {
  const a = rgb(ink);
  const b = rgb(paper);
  if (!a || !b) return amount < 0.5 ? paper : ink;
  return "rgb(" + a.map((channel, i) => Math.round(channel * amount + b[i] * (1 - amount))).join(",") + ")";
}

function useDesign(theme: Theme, compact: boolean) {
  const { t, locale } = useTranslation(messages);
  const c = theme.colors;
  const base = theme.fontSize?.base ?? 14;
  const sm = theme.fontSize?.sm ?? 12;
  const code = theme.fontSize?.code ?? 13;
  const colors = useMemo(() => {
    const success = rgb(c.statusSuccess);
    const blue = success ? `rgb(${success[0]},${success[2]},${success[1]})` : c.accent;
    return [blue, c.statusSuccess, c.statusWarning, c.statusDanger, c.accent, mix(c.statusDanger, blue, 0.45)];
  }, [c]);
  return {
    t, locale, c, base, sm, code, compact, colors,
    accent: colors[0], shade: mix(colors[0], c.surface0, 0.13),
    divider: { borderColor: c.border, borderBottomWidth: 1 },
  };
}

export const DesignContext = createContext<ReturnType<typeof useDesign> | null>(null);

export function Design({ theme, compact, children }: { theme: Theme; compact: boolean; children: ReactNode }) {
  return <DesignContext.Provider value={useDesign(theme, compact)}>{children}</DesignContext.Provider>;
}
export function useUI() {
  const design = useContext(DesignContext);
  if (!design) throw new Error("Missing Git Graph theme");
  return design;
}

export function Label({ children, color, muted, small, bold, code, style, lines = 1, selectable }: {
  children: ReactNode; color?: string; small?: boolean; muted?: boolean; bold?: boolean;
  code?: boolean; style?: StyleProp<TextStyle>; lines?: number; selectable?: boolean;
}) {
  const { c, base, sm } = useUI();
  return <Text selectable={selectable} numberOfLines={lines || undefined} style={[{
    color: color ?? (muted ? c.foregroundMuted : c.foreground),
    fontSize: small ? sm : base, fontFamily: code ? mono : undefined,
    fontWeight: bold ? "600" : "400", flexShrink: 1,
  }, style]}>{children}</Text>;
}

export function Click({ label, children, onPress, disabled, selected, expanded, style, hover, testID }: {
  label: string; children: ReactNode; onPress: () => void; disabled?: boolean; selected?: boolean;
  expanded?: boolean;
  style?: ViewStyle; hover?: string; testID?: string;
}) {
  const { c, shade } = useUI();
  const [over, setOver] = useState(false);
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} testID={testID}
    accessibilityState={{ disabled: !!disabled, selected: !!selected, expanded }}
    disabled={disabled} onPress={onPress} onHoverIn={() => setOver(true)} onHoverOut={() => setOver(false)}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => ({
      ...style, opacity: disabled ? 0.42 : pressed ? 0.68 : 1,
      backgroundColor: selected ? shade : !disabled && (over || focused) ? hover ?? c.surface2 : style?.backgroundColor,
    })}>{children}</Pressable>;
}

export function Button({ label, icon, onPress, disabled, active, primary, text, small, wide, color, testID }: {
  label: string; icon?: string; onPress: () => void; disabled?: boolean; active?: boolean;
  primary?: boolean; text?: string; small?: boolean; wide?: boolean; color?: string; testID?: string;
}) {
  const { c, compact } = useUI();
  const ink = primary ? c.accentForeground : color ?? (active ? c.foreground : c.foregroundMuted);
  const size = small ? (compact ? 32 : 26) : (compact ? 38 : 32);
  return <Click label={label} onPress={onPress} disabled={disabled} selected={active} testID={testID}
    hover={primary ? mix(c.accentForeground, c.accent, 0.12) : undefined}
    style={{ ...row, gap: 6, minHeight: size, minWidth: size, flexShrink: text ? 1 : 0,
      paddingHorizontal: text ? (small ? 7 : 10) : 4, justifyContent: "center", borderRadius: 6,
      alignSelf: wide ? "stretch" : undefined, backgroundColor: primary ? c.accent : undefined }}>
    {icon && <Icon name={icon} color={ink} size={small ? 14 : 16} />}
    {text && <Label small={small} color={ink} bold={primary || active}>{text}</Label>}
  </Click>;
}

export function Search({ value, set, placeholder, inputRef, onSubmit }: {
  value: string; set: (text: string) => void; placeholder: string;
  inputRef?: Ref<NativeInput>; onSubmit?: () => void;
}) {
  const { c, sm, compact, t } = useUI();
  const [active, setActive] = useState(false);
  return <View style={{ ...line, flex: 1, minWidth: 0, paddingLeft: 9, paddingRight: 3,
    backgroundColor: c.surface0, borderColor: active ? c.accent : c.border, borderWidth: 1, borderRadius: 6,
    height: compact ? 38 : 32 }}>
    <Icon name="Search" color={c.foregroundMuted} size={14} />
    <TextInput ref={inputRef} value={value} maxLength={512} onChangeText={set} placeholder={placeholder} accessibilityLabel={placeholder}
      autoCorrect={false} autoCapitalize="none" onFocus={() => setActive(true)} onBlur={() => setActive(false)}
      onSubmitEditing={onSubmit} returnKeyType="search" placeholderTextColor={c.foregroundMuted}
      style={{ ...fill, padding: 0, height: "100%", fontSize: sm, color: c.foreground }} />
    {!!value && <Button small label={t("clear")} icon="X" onPress={() => set("")} />}
  </View>;
}

export function Count({ value, color }: { value: number; color?: string }) {
  const { c, sm } = useUI();
  return <View style={{ borderRadius: 5, minWidth: 20, paddingHorizontal: 5, paddingVertical: 2,
    backgroundColor: color ? mix(color, c.surface1, 0.15) : c.surface2, alignItems: "center" }}>
    <Label bold color={color ?? c.foregroundMuted} style={{ fontSize: Math.max(10, sm - 1), fontVariant: ["tabular-nums"] }}>{value}</Label>
  </View>;
}

export function Avatar({ name, size = 23 }: { name: string; size?: number }) {
  const { colors, c } = useUI();
  const color = colors[Array.from(name).reduce((n, ch) => n + ch.charCodeAt(0), 0) % colors.length];
  const parts = name.trim().split(/\s+/);
  const initials = parts.length > 1 ? (parts[0][0] + parts[parts.length - 1][0]) : Array.from(name).slice(0, 2).join("");
  return <View style={{ width: size, height: size, borderRadius: size, alignItems: "center", justifyContent: "center", backgroundColor: mix(color, c.surface0, 0.2) }}>
    <Label bold color={mix(color, c.foreground, 0.45)} style={{ fontSize: Math.round(size * 0.4) }}>{initials.toUpperCase()}</Label>
  </View>;
}

export function Notice({ icon, title, detail, action, danger }: {
  icon: string; title: string; detail?: string; action?: ReactNode; danger?: boolean;
}) {
  const { c } = useUI();
  return <View style={{ ...fill, justifyContent: "center", alignItems: "center", gap: 9, padding: 20 }}>
    <Icon name={icon} size={26} color={danger ? c.statusDanger : c.foregroundMuted} />
    <Label bold lines={0} style={{ textAlign: "center" }}>{title}</Label>
    {!!detail && <Label muted small selectable lines={0} style={{ textAlign: "center", maxWidth: 480 }}>{detail}</Label>}
    {action}
  </View>;
}

export function errorMessage(error: unknown, t: ReturnType<typeof useDesign>["t"]) {
  const message = error instanceof Error ? error.message : String(error);
  if (/not a git repository|must be run in a work tree/i.test(message)) return t("outside");
  if (message.includes("GIT_GRAPH_STALE")) return t("stale");
  if (message.includes("GIT_GRAPH_BUSY")) return t("busy");
  if (message.includes("GIT_GRAPH_OVERLAP")) return t("overlap");
  const reasons = ["noRemote", "noTracking", "noChanges", "noStaged", "noHead", "needsClean", "detached", "inProgress"] as const;
  const reason = reasons.find((key) => message.includes("GIT_GRAPH_BLOCKED:" + key));
  return reason ? t(reason) : message.replace(/^Request failed:\s*/, "").replace(/\s+requestType=plugin\.rpc\.invoke\.request code=\w+$/, "");
}
