import {
  defineRpc,
  defineSettings,
  type PluginAttachmentItem,
  PluginAttachmentSearchPayloadSchema,
} from "@getpaseo/plugin";
import { z } from "zod";

export const modes = ["plan", "debug", "multitask", "ask"] as const;
export type Mode = (typeof modes)[number];
export const sourceId = "work-mode";

const note = z.string().max(1000).default("");
export const workerCounts = ["2", "3", "4"] as const;
export const preferences = defineSettings({
  id: "modes",
  scope: "host",
  version: 1,
  schema: z.object({
    nativePlan: z.boolean().default(true),
    parallelism: z.enum(workerCounts).default("2"),
    plan: note,
    debug: note,
    multitask: note,
    ask: note,
  }),
});
export type Preferences = z.output<typeof preferences.schema>;

export const searchModes = defineRpc({
  name: "modes.search",
  input: z.object({ query: z.string() }),
  output: PluginAttachmentSearchPayloadSchema,
});

export const labels = {
  en: { plan: "Plan", debug: "Debug", multitask: "Multitask", ask: "Ask" },
  ko: { plan: "계획", debug: "디버그", multitask: "멀티태스크", ask: "질문" },
};

export function instructions(mode: Mode, settings: Preferences): string {
  switch (mode) {
    case "plan":
      return "Inspect the relevant code without making changes. Resolve important ambiguities with focused questions. Propose a step-by-step plan with affected files, trade-offs and verification. Stop for approval before implementation.";
    case "debug":
      return "Reproduce the reported problem. Use failing tests, existing logs or minimal temporary diagnostics to test hypotheses. Avoid logging secrets. Explain the evidence for the cause, make the smallest fix within scope, remove your temporary diagnostics and rerun the reproduction and regression checks. State anything you could not verify.";
    case "multitask":
      return `I explicitly request parallel subagents for independent parts of this task. Use at most ${settings.parallelism} concurrent subagents where supported and permitted. Assign disjoint files to writers, serialize dependent changes, review and integrate the results, then verify together. If parallel work is unavailable or unsafe, proceed sequentially and say why. Report which tasks actually ran in parallel.`;
    case "ask":
      return "Answer the question using read-only inspection. Do not edit files, run commands that change state, delegate work or take external actions. Cite relevant code paths or evidence and distinguish uncertainty. If implementation is requested, explain the approach and wait for a separate request outside Ask mode.";
  }
}

export function modeItem(mode: Mode, settings: Preferences, locale?: string): PluginAttachmentItem {
  const name = labels.en[mode];
  const korean = labels.ko[mode];
  const extra = settings[mode].trim();
  return {
    id: mode,
    identifier: locale?.startsWith("ko") ? "이번 요청" : "One request",
    title: locale ? (locale.startsWith("ko") ? korean : name) : `${name} · ${korean}`,
    resourceType: "work-mode",
    url: `urn:paseo:work-modes:${mode}`,
    text: [
      `Paseo work mode selected by the user for this request only: ${name}.`,
      "Respond in the user's language. If multiple work modes are attached, ask which to use before taking action.",
      instructions(mode, settings),
      extra,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
