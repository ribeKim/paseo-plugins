<!-- npm shows this file; the Paseo registry shows OVERVIEW.md. The sections after Install repeat
OVERVIEW.md, so change both together. -->

# Prompt suggestions for Paseo

[설치 방법](#install) · [한국어 사용 안내](OVERVIEW.ko.md)

A [Paseo](https://paseo.sh) plugin that predicts the message you are likely to send next when an agent finishes a turn, and puts it one keystroke away.

On web and desktop the suggestion appears as the greyed-out placeholder of the agent's message box. Press Tab in the empty box to fill it in, then edit it or press Enter to send. Typing anything else dismisses it, and it disappears as soon as the agent starts its next turn. Where there is no Tab key, in the iOS and Android apps and on phone-sized web (a mobile browser or the installed web app), the suggestion appears instead as a small card below the agent's last reply, with Send and Copy buttons.

Suggestions start from the second exchange of a conversation and only follow turns that completed. Subagents get none.

![The suggestion as the message box placeholder on desktop](https://raw.githubusercontent.com/961853266hyt/paseo-plugins/main/plugins/prompt-suggestions/assets/desktop-placeholder.png)

![The suggestion as a card on a phone](https://raw.githubusercontent.com/961853266hyt/paseo-plugins/main/plugins/prompt-suggestions/assets/phone-card.png)

## Install

Paseo에서 **설정 → 플러그인 → ⋯ → 소스에서 설치**를 엽니다. **플러그인 소스**에 아래 주소를 붙여넣고 **설치**를 누르세요. 호스트에서 Claude Code CLI 로그인이 필요합니다. 기본 설정에서는 모든 에이전트의 최근 대화 일부를 Anthropic에 보내며 Claude 사용량이 차감됩니다. [추천 대상 설정](OVERVIEW.ko.md)

For this fork with Korean translations, open **Settings → Plugins → ⋯ → Install from source**, paste the following into **Plugin source** and select **Install**. Read [what it sends](#what-it-sends-and-where) first. By default, predictions send recent conversation excerpts from all agents to Anthropic through Claude Code.

```text
github:ribeKim/paseo-plugins:plugins/prompt-suggestions
```

Or install on the daemon host and check that the status is `running`.

```sh
paseo plugin install github:ribeKim/paseo-plugins:plugins/prompt-suggestions
paseo plugin ls prompt-suggestions
```

### Local install

`prompt-suggestions.zip`을 받은 경우 호스트에 압축을 풀고, **플러그인 소스**에 `paseo-plugin.json`이 들어 있는 폴더의 절대 경로를 입력하세요. 설치 후에도 이 폴더를 유지하세요.

If you have `prompt-suggestions.zip`, extract it on the daemon host. Paste the absolute path of the folder containing `paseo-plugin.json` into **Plugin source**. Keep that folder in place while the plugin is installed.

For local development, run `paseo plugin install ./plugins/prompt-suggestions` from the repository root. Run `paseo plugin reload prompt-suggestions` after edits.

### Upstream releases

The [Paseo plugin registry](https://paseo.sh/plugins) installs the reviewed upstream version. The Git, local, registry and npm versions share the ID `prompt-suggestions`. Choose one source per host.

```bash
paseo plugin add 961853266hyt/prompt-suggestions
```

You can also install the upstream npm package directly.

```bash
paseo plugin install npm:paseo-prompt-suggestions
```

Update a Git, registry or npm installation with `paseo plugin update prompt-suggestions`. Plugins are trusted code. The server part runs on the daemon host and the client part runs inside the Paseo app.

## Requirements

Requires Paseo 0.11.2 or later and the Claude Code CLI (`claude`) installed and signed in on the daemon host. Every prediction runs on Claude Haiku through that CLI by default, whichever agent you are talking to.

On Paseo 0.13 or later the plugin shows its text in the app's language, English, Korean or Simplified Chinese; earlier versions show English.

## Settings

Open **Settings → Plugins → Prompt suggestions**. In older apps, choose **Settings** from the plugin's ⋯ menu. These settings apply to every client of the host.

- **Suggest for**: All agents, the default, or Claude agents only. Choose Claude agents only to keep conversations with Codex, OpenCode and other agents from being sent to Anthropic.
- **Model**: Latest Haiku (the default), Latest Sonnet or Latest Opus, which follow the newest model of each family, or a specific Claude model from the list Paseo offers for Claude agents. Larger models predict more slowly and use more of your Claude usage.

A change is saved as soon as you choose it and applies from the next prediction, without reloading the plugin.

## What it sends and where

After each completed turn, the plugin takes the most recent part of the conversation (user and agent messages, plus one line per tool call with its name and status, about 6,000 characters at most) and passes it to `claude -p` on the daemon host, which sends it to Anthropic. Unless you choose Claude agents only in the settings, this applies to every agent: with Codex, OpenCode or any other non-Claude agent, that part of the conversation still goes to Anthropic to make the prediction. The run has no tools, no MCP servers, no hooks and no saved session, so it cannot act on your project and does not appear in your Claude Code history. It also loads none of your CLAUDE.md, rules or memory files, so your personal `~/.claude/CLAUDE.md` is not sent along. Your Claude Code settings still apply, so a gateway, proxy, Bedrock or Vertex setup or `apiKeyHelper` you configured there is used as usual. It counts toward your Claude usage like any other request. Suggestions arrive two to five seconds after a turn ends.

At most two predictions run at once across all agents; the rest wait their turn. A prediction that cannot start within 15 seconds is skipped, and one still waiting when the agent starts its next turn never runs.

## Limits

The web and desktop placeholder relies on how the Paseo app currently renders its message box, not on a plugin API. If a Paseo update changes that, the plugin falls back to the card instead of the placeholder. Suggestions are kept in the daemon's memory and are gone after a daemon restart. So far the plugin has been tested with Claude Code agents only.

## Changes and license

See the [changelog](https://github.com/961853266hyt/paseo-plugins/blob/main/plugins/prompt-suggestions/CHANGELOG.md). Source: [961853266hyt/paseo-plugins](https://github.com/961853266hyt/paseo-plugins/tree/main/plugins/prompt-suggestions). MIT license.
