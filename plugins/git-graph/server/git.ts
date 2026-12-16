import { realpath } from "node:fs/promises";
import { spawnProcess, type PluginHandlerContext } from "@getpaseo/plugin/server";

type Options = {
  literalPaths?: boolean;
  limit?: number;
  truncate?: boolean;
  timeout?: number;
  codes?: number[];
  input?: string;
};

function diagnostics(text: string) {
  return text.replace(/([a-z][\w+.-]*:\/\/)[^\s/]*@/gi, "$1***@")
    .replace(/\x1b\[[0-9;]*m/g, "").trim().slice(-2048);
}

// A daemon started from a Git hook might otherwise reuse that hook's repository or index.
function environment() {
  const env = { ...process.env };
  for (const key of [
    "GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_PREFIX", "GIT_LITERAL_PATHSPECS", "GIT_GLOB_PATHSPECS",
    "GIT_NOGLOB_PATHSPECS", "GIT_ICASE_PATHSPECS",
  ]) delete env[key];
  return {
    ...env, LC_ALL: "C", GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0",
    GIT_NO_LAZY_FETCH: "1", GIT_EDITOR: "false", GIT_MERGE_AUTOEDIT: "no",
  };
}

// Only fixed Git subcommands reach this runner. Paseo resolves the executable
// against PATH on Windows too, independently of the workspace directory.
export function run(cwd: string, args: string[], options: Options = {}) {
  const { limit = 8 * 1024 * 1024, timeout = 20_000, codes = [0] } = options;
  return new Promise<{ text: string; truncated: boolean; code: number }>((resolve, reject) => {
    const child = spawnProcess("git", [
      "--no-pager", ...(options.literalPaths ? ["--literal-pathspecs"] : []),
      "-c", "color.ui=false", "-c", "core.quotePath=false", ...args,
    ], {
      cwd, shell: false, windowsHide: true, stdio: "pipe", env: environment(),
    });
    const chunks: Buffer[] = [];
    let size = 0;
    let stderr = "";
    let truncated = false;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeout);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr = (stderr + chunk).slice(-8192); });
    child.stdout.on("data", (chunk: Buffer) => {
      if (truncated) return;
      chunks.push(chunk.subarray(0, limit - size));
      size += chunk.length;
      if (size > limit) {
        truncated = true;
        child.kill();
      }
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (timedOut) return reject(new Error("Git timed out. Check the repository and authentication."));
      if (truncated && !options.truncate) return reject(new Error("Git output exceeds the size limit."));
      const text = Buffer.concat(chunks).toString("utf8");
      if (!truncated && (code === null || !codes.includes(code))) {
        return reject(new Error(diagnostics(stderr || text) || "Git command failed."));
      }
      resolve({ text, truncated, code: code ?? -1 });
    });
    child.stdin.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code !== "EPIPE") reject(error);
    });
    child.stdin.end(options.input);
  });
}

export async function git(cwd: string, args: string[], options?: Options) {
  return (await run(cwd, args, options)).text;
}

export async function rootOf(directory: string) {
  const root = await git(directory, ["rev-parse", "--show-toplevel"]);
  return realpath(root.replace(/\r?\n$/, ""));
}

// Never accept a directory supplied by a client. Resolve the workspace on its own daemon.
export async function workspaceRoot(id: string, { paseo }: PluginHandlerContext) {
  const workspace = await paseo.workspaces.ref(id).refresh();
  if (!workspace?.workspaceDirectory) throw new Error("Workspace unavailable.");
  return rootOf(workspace.workspaceDirectory);
}

export function fields(raw: string) {
  return raw ? raw.replace(/\0$/, "").split("\0") : [];
}
