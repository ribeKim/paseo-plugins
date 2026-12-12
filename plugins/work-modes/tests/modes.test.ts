import type { PluginComposer, PluginComposerAttachment } from "@getpaseo/plugin/client";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { describe, expect, it, vi } from "vitest";
import { selectedMode, selectMode } from "../client/selection";
import contribute from "../index.server";
import { modeItem, modes, preferences, searchModes, sourceId, type Mode } from "../shared/modes";

const defaults = preferences.schema.parse({});

function attachment(mode: Mode): PluginComposerAttachment {
  return { sourceId, item: modeItem(mode, defaults, "ko-KR") };
}

function composer(provider = "codex", plan = false) {
  const attachments: PluginComposerAttachment[] = [];
  const agent = {
    provider,
    model: null,
    mode: "auto-review",
    thinking: null,
    options: { plan_mode: plan, service_tier: "fast" },
    metadata: {},
  };
  return {
    agent,
    attachments,
    prompt: "원래 질문\n#reference",
    setOptions: vi.fn(async (patch) => {
      Object.assign(agent.options, patch);
    }),
    addAttachment: vi.fn((entry) => {
      attachments.push(entry);
    }),
    removeAttachment: vi.fn(({ sourceId, itemId }) => {
      const index = attachments.findIndex((a) => a.sourceId === sourceId && a.item.id === itemId);
      if (index !== -1) attachments.splice(index, 1);
    }),
  } satisfies Pick<
    PluginComposer,
    "agent" | "attachments" | "prompt" | "setOptions" | "addAttachment" | "removeAttachment"
  >;
}

describe("composer", () => {
  it("uses native Plan, follows built-in approval and leaves other options alone", async () => {
    const c = composer();
    await selectMode(c, "plan", defaults, "ko");
    expect(c.setOptions).toHaveBeenCalledWith({ plan_mode: true });
    expect(c.attachments).toHaveLength(0);
    expect(selectedMode(c)).toBe("plan");
    c.agent.options.plan_mode = false;
    expect(selectedMode(c)).toBe("agent");
    expect(c.agent.options.service_tier).toBe("fast");
    expect(c.agent.mode).toBe("auto-review");
  });

  it("exits native Plan when selecting another mode, including Agent", async () => {
    for (const mode of ["agent", "debug", "ask", "multitask"] as const) {
      const c = composer("codex", true);
      await selectMode(c, mode, defaults, "ko");
      expect(c.setOptions).toHaveBeenCalledWith({ plan_mode: false });
      expect(selectedMode(c)).toBe(mode);
    }
  });

  it("leaves the previous selection intact on a provider error", async () => {
    const c = composer();
    c.attachments.push(attachment("ask"));
    c.setOptions.mockRejectedValueOnce(new Error("Unsupported option"));
    await expect(selectMode(c, "plan", defaults, "en")).rejects.toThrow("Unsupported option");
    expect(selectedMode(c)).toBe("ask");
    expect(c.removeAttachment).not.toHaveBeenCalled();
  });

  it("replaces only its own mode, without rewriting the prompt or touching other composers", async () => {
    const c = composer();
    const other = composer();
    const unrelated = { ...attachment("plan"), sourceId: "different" };
    c.attachments.push(unrelated);
    for (const mode of ["ask", "debug", "multitask", "ask"] as const) {
      await selectMode(c, mode, defaults, "ko-KR");
      expect(selectedMode(c)).toBe(mode);
      expect(c.attachments).toEqual([unrelated, attachment(mode)]);
    }
    expect(c.prompt).toBe("원래 질문\n#reference");
    expect(c.setOptions).not.toHaveBeenCalled();
    expect(selectedMode(other)).toBe("agent");
    await selectMode(c, "agent", defaults, "en");
    expect(c.attachments).toEqual([unrelated]);
    expect(selectedMode(c)).toBe("agent");
  });

  it("clears conflicts from the attachment menu or a native toggle", async () => {
    const c = composer();
    c.attachments.push(attachment("debug"), attachment("ask"));
    expect(selectedMode(c)).toBe("conflict");
    await selectMode(c, "ask", defaults, "ko");
    expect(c.attachments).toEqual([attachment("ask")]);
    c.agent.options.plan_mode = true;
    expect(selectedMode(c)).toBe("conflict");
    await selectMode(c, "agent", defaults, "ko");
    expect(selectedMode(c)).toBe("agent");
  });

  it("uses a one-request plan on other providers or when native Plan is off", async () => {
    for (const provider of ["claude", "codex"]) {
      const c = composer(provider);
      await selectMode(c, "plan", { ...defaults, nativePlan: provider !== "codex" }, "en");
      expect(c.setOptions).not.toHaveBeenCalled();
      expect(c.attachments[0]?.item.text).toContain("Stop for approval");
      c.attachments.length = 0; // host clears sent or removed attachments
      expect(selectedMode(c)).toBe("agent");
    }
  });

  it("keeps the optional note separate from persistent Codex Plan", async () => {
    const c = composer();
    await selectMode(c, "plan", { ...defaults, plan: "  단계마다 비용 표시  " }, "ko");
    expect(c.attachments[0]?.item.text).toMatch(/단계마다 비용 표시$/);
    c.attachments.length = 0;
    expect(selectedMode(c)).toBe("plan");
  });
});

describe("settings and request snapshots", () => {
  it("provides defaults and validates notes and concurrency", () => {
    expect(defaults.parallelism).toBe("2");
    expect(defaults.nativePlan).toBe(true);
    expect(preferences.schema.safeParse({ ask: "x".repeat(1001) }).success).toBe(false);
    expect(preferences.schema.safeParse({ parallelism: "20" }).success).toBe(false);
  });

  it("scopes settings to each request and mode", () => {
    const settings = { ...defaults, parallelism: "3", ask: "사용 예시 포함" } as const;
    const items = modes.map((mode) => modeItem(mode, settings, "ko-KR"));
    expect(searchModes.output.parse({ items }).items).toEqual(items);
    expect(items[1].text).toContain("reproduction and regression checks");
    expect(items[2].text).toContain("at most 3 concurrent subagents");
    expect(items[2].text).toContain("proceed sequentially");
    expect(items[2].text).not.toContain(settings.ask);
    expect(items[3].title).toBe("질문");
    expect(items[3].text).toContain("read-only");
    expect(items[3].text).toContain(settings.ask);
    for (const item of items) expect(item.text).toContain("this request only");
  });

  it("serves the attachment picker in English and Korean and surfaces settings errors", async () => {
    const read = vi.fn().mockResolvedValue({ status: "ready", values: defaults });
    const handle = vi.fn();
    contribute({ registerSettings: () => ({ read }), handle } as unknown as PluginServerContext);
    const [contract, search] = handle.mock.calls[0];
    expect(contract).toBe(searchModes);
    expect((await search({ query: "" })).items).toHaveLength(4);
    for (const query of [" Ask ", "질문"]) {
      expect((await search({ query })).items).toEqual([modeItem("ask", defaults)]);
    }
    read.mockResolvedValueOnce({ status: "invalid", error: "Invalid preferences" });
    await expect(search({ query: "" })).rejects.toThrow("Invalid preferences");
  });
});
