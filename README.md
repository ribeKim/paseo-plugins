# Paseo plugins

**한국어 사용 안내**

[작업 모드](plugins/work-modes/OVERVIEW.ko.md) · [프롬프트 추천](plugins/prompt-suggestions/OVERVIEW.ko.md)

Plugins for [Paseo](https://paseo.sh), one per directory under `plugins/`.

| Plugin | What it does | Downloads |
| --- | --- | --- |
| [Work modes](plugins/work-modes) | Select Plan, Debug, Multitask or Ask in the composer. Supports native Codex Plan and custom instructions. Paseo 0.21.1 or later. | Local |
| [Prompt suggestions](plugins/prompt-suggestions) | Predicts your next prompt after each agent turn. Tab accepts it on web and desktop; phones get a tap-to-send card. Needs the Claude Code CLI on the daemon host. | [![npm downloads](https://img.shields.io/npm/dt/paseo-prompt-suggestions)](https://www.npmjs.com/package/paseo-prompt-suggestions) |

## Install

For Work modes, follow the [local installation guide](plugins/work-modes/README.md#local-install).

Install Prompt suggestions from the [plugin registry](https://paseo.sh/plugins) with

```bash
paseo plugin add 961853266hyt/prompt-suggestions
```

The registry installs the reviewed version. To get a release as soon as it is published, run
`paseo plugin install npm:paseo-prompt-suggestions`. Update it later with
`paseo plugin update prompt-suggestions`.

Plugins are trusted code: server code runs on the daemon host and client code runs inside the
Paseo app. Each plugin's README says what it reads, sends and needs.

## Contributing

Issues and pull requests are welcome.

```bash
npm install
npm run typecheck
npm test
```

Try a working copy with `paseo plugin install /absolute/path/to/plugins/<name>` and run
`paseo plugin reload <id>` after a change. Add changelog entries under `## [Unreleased]` in the
plugin's `CHANGELOG.md` and leave its version alone: it is set at release.
