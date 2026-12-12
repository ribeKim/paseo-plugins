import { describe, expect, test } from "vitest";
import en from "../client/locales/en.json";
import ko from "../client/locales/ko.json";
import zhCN from "../client/locales/zh-CN.json";

type Resource = { readonly [key: string]: string | Resource };

function leaves(resource: Resource, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(resource)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [inner, text] of leaves(value, path)) out.set(inner, text);
  }
  return out;
}

const placeholders = (text: string) => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();

describe("translations", () => {
  test.each([["ko", ko], ["zh-CN", zhCN]] as const)("%s covers every English key and placeholder", (_, resource) => {
    const english = leaves(en);
    const translated = leaves(resource);
    expect([...translated.keys()].sort()).toEqual([...english.keys()].sort());
    for (const [key, text] of english) expect(placeholders(translated.get(key)!), key).toEqual(placeholders(text));
  });

  test("English is used where the app has no translations", async () => {
    const { textNow } = await import("../client/i18n");
    const client = {} as Parameters<typeof textNow>[0];
    expect(textNow(client, "errors.loadFailed", { error: "boom" })).toBe("Could not open this image: boom");
  });
});
