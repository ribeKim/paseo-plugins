# Paseo plugins

## Paseo에 설치하기

원하는 플러그인만 골라 설치하세요. **앱에서 설치**하거나 [터미널 명령](#터미널에서-설치하기)을 사용하면 됩니다. GitHub에서 바로 설치할 때는 저장소를 따로 내려받거나 빌드할 필요가 없습니다.

### Git 그래프 (Git Graph)

브랜치 그래프에서 커밋을 비교하고 파일이나 수정 구간별로 스테이징한 뒤 커밋하세요. 브랜치 전환, 병합, 체리픽, 스태시와 원격 동기화도 지원합니다. Paseo 앱과 데몬 0.21.4 이상 및 호스트의 Git CLI가 필요합니다.

[로컬 폴더나 ZIP으로 설치](#로컬-폴더나-zip으로-설치하기)한 뒤 **새 탭 → Git 그래프** 또는 **⌘K / Ctrl+K → Git 그래프 열기**를 선택하세요. [화면과 사용 안내](plugins/git-graph/OVERVIEW.ko.md)

### 앱에서 설치하기

1. **설정 → 플러그인**에서 대상 호스트를 확인하고 플러그인 사용을 켜세요.
2. 오른쪽 위 **⋯ → 소스에서 설치**를 선택하세요.
3. **플러그인 소스**에 아래 주소 중 하나를 붙여넣고 **설치**를 누르세요. 각 플러그인이 별도 폴더에 있으므로 끝의 `:plugins/…`까지 복사하세요.
4. 실행 확인 창이 뜨면 플러그인 이름과 호스트를 확인하고 신뢰하는 경우 **허용**을 누르세요. 플러그인은 호스트에서 사용자 권한으로 실행됩니다.

#### 작업 모드 (Work modes)

```text
github:ribeKim/paseo-plugins:plugins/work-modes
```

Paseo 앱과 데몬 모두 0.21.1 이상이 필요합니다. 설치 후 입력창의 **일반** 또는 더보기 메뉴에서 **계획 · 디버그 · 멀티태스크 · 질문**을 고를 수 있습니다. [작업 모드 사용 안내](plugins/work-modes/OVERVIEW.ko.md)

#### 프롬프트 추천 (Prompt suggestions)

Paseo 0.11.2 이상과 호스트에서 로그인한 Claude Code CLI가 필요합니다. 한국어는 0.13부터 지원합니다. **기본 설정에서는 Codex를 포함한 모든 에이전트의 최근 대화 일부를 Anthropic에 보내며 Claude 사용량이 차감됩니다.** [데이터 전송 범위와 설정](plugins/prompt-suggestions/OVERVIEW.ko.md)

```text
github:ribeKim/paseo-plugins:plugins/prompt-suggestions
```

설치 후 **설정 → 플러그인 → Prompt suggestions**에서 추천 대상과 모델을 확인하세요. 대화가 두 번째로 오간 뒤부터 추천이 표시될 수 있습니다.

### 터미널에서 설치하기

Paseo 데몬이 실행되는 컴퓨터에서 원하는 플러그인의 명령을 실행하세요. 두 번째 명령의 `STATUS`가 `running`이면 설치가 완료된 상태입니다.

**Git 그래프** (이 저장소 루트에서 실행)

```sh
paseo plugin install "$PWD/plugins/git-graph"
paseo plugin ls git-graph
```

**작업 모드**

```sh
paseo plugin install github:ribeKim/paseo-plugins:plugins/work-modes
paseo plugin ls work-modes
```

**프롬프트 추천**

```sh
paseo plugin install github:ribeKim/paseo-plugins:plugins/prompt-suggestions
paseo plugin ls prompt-suggestions
```

macOS에서 `paseo` 명령을 찾지 못하면 `/Applications/Paseo.app/Contents/Resources/bin/paseo`로 바꿔 실행하세요. 이미 설치한 Git 버전은 `paseo plugin update work-modes` 또는 `paseo plugin update prompt-suggestions`로 업데이트하세요.

### 로컬 폴더나 ZIP으로 설치하기

1. 저장소를 내려받았다면 `plugins/git-graph`, `plugins/work-modes` 또는 `plugins/prompt-suggestions` 폴더를 사용하세요. ZIP을 받았다면 데몬이 실행되는 컴퓨터에 압축을 푸세요.
2. **설정 → 플러그인 → ⋯ → 소스에서 설치**에서 `paseo-plugin.json`이 들어 있는 폴더의 **절대 경로**를 입력하세요.
3. **설치**를 누르고 **설치됨**에서 해당 플러그인이 켜졌는지 확인하세요. Paseo가 이 폴더에서 직접 실행하므로 설치 후에도 폴더를 유지하세요.

ZIP이 필요하면 저장소 루트에서 `npm run pack:plugins`를 실행하세요. `dist/git-graph.zip`, `dist/work-modes.zip`, `dist/prompt-suggestions.zip`이 생성됩니다. 압축할 때 macOS와 Linux는 `zip`, Windows는 `tar.exe`를 사용합니다.

## Plugins

Plugins for [Paseo](https://paseo.sh), one per directory under `plugins/`.

| Plugin | What it does | Install |
| --- | --- | --- |
| [Git Graph](plugins/git-graph) | Explore branch history, compare commits, stage files or hunks, commit and sync with a remote. Requires Paseo 0.21.4 or later and Git. | [Local folder or ZIP](plugins/git-graph/README.md#install) |
| [Work modes](plugins/work-modes) | Select Plan, Debug, Multitask or Ask in the composer. Supports native Codex Plan and custom instructions. Paseo 0.21.1 or later. | [GitHub](plugins/work-modes/README.md#install) |
| [Prompt suggestions](plugins/prompt-suggestions) | Predicts your next prompt after each agent turn. Tab accepts it on web and desktop. Phones get a tap-to-send card. Needs the Claude Code CLI on the daemon host. | [GitHub](plugins/prompt-suggestions/README.md#install) · [Upstream npm](https://www.npmjs.com/package/paseo-prompt-suggestions) |

## Install

Open **Settings → Plugins → ⋯ → Install from source**. Paste one of the [GitHub sources](https://paseo.sh/docs/plugins/reference#plugin-sources) above, including its subdirectory, and select **Install**. If the app asks for permission to run the plugin, check the plugin and host before allowing it. You can also run the [CLI commands](#터미널에서-설치하기) on the daemon host.

Prompt suggestions uses Claude Code and sends recent conversation excerpts from all agents to Anthropic by default. See its [settings and data use](plugins/prompt-suggestions/README.md#settings) before installing.

Check for `running` with `paseo plugin ls`. Use `paseo plugin update <id>` for Git installations.
If the macOS desktop app is installed in `/Applications` and `paseo` is missing from your shell, use
`/Applications/Paseo.app/Contents/Resources/bin/paseo` in its place.

Plugins are trusted code. Server code runs on the daemon host and client code runs inside the
Paseo app. Each plugin's README says what it reads, sends and needs.

For a host without GitHub access, run `npm run pack:plugins` on the machine with this checkout.
Transfer the desired ZIP from `dist/`, extract it on the daemon host, and paste the absolute path
of the directory containing `paseo-plugin.json` into **Plugin source**. Keep that directory in place.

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
