# Paseo plugins

[Paseo](https://paseo.sh)에서 **Git 그래프**, **작업 모드**, **프롬프트 추천**을 사용할 수 있습니다. 원하는 플러그인의 주소 한 줄만 복사하면 됩니다.

## Paseo에 설치하기

1. **설정 → 플러그인**에서 설치할 호스트를 선택하고 플러그인 사용을 켭니다.
2. 오른쪽 위 **⋯ → 소스에서 설치**를 엽니다.
3. 아래에서 원하는 주소를 끝까지 복사해 **플러그인 소스**에 붙여넣고 **설치**를 누릅니다.
4. 실행 확인 창이 뜨면 플러그인 이름과 호스트를 확인합니다. 플러그인은 호스트에서 사용자 권한으로 실행되므로 신뢰하는 경우에만 **허용**을 누릅니다.

### Git 그래프 (Git Graph)

```text
github:ribeKim/paseo-plugins:plugins/git-graph
```

**왼쪽 사이드바 하단 → Git 그래프**를 누르면 전용 화면이 열립니다. 상단의 워크스페이스 이름을 눌러 저장소를 바꿀 수 있습니다. 현재 워크스페이스의 탭으로 열려면 **새 탭 → Git 그래프**를 선택하거나 `⌘K` 또는 `Ctrl+K`로 **Git 그래프 열기**를 검색하세요.

브랜치가 갈라지고 합쳐진 지점을 그래프로 살펴보고, 커밋 두 개를 비교하거나 파일의 일부만 골라 커밋할 수 있습니다. Paseo 앱과 데몬 모두 0.21.4 이상이어야 하며 호스트에 Git이 필요합니다. [화면과 사용법](plugins/git-graph/OVERVIEW.ko.md)

### 작업 모드 (Work modes)

```text
github:ribeKim/paseo-plugins:plugins/work-modes
```

입력창의 **일반** 또는 더보기 메뉴에서 **계획 · 디버그 · 멀티태스크 · 질문**을 선택하세요. Paseo 앱과 데몬 모두 0.21.1 이상이 필요합니다. [작업 모드 사용법](plugins/work-modes/OVERVIEW.ko.md)

### 프롬프트 추천 (Prompt suggestions)

**기본 설정에서는 Codex를 포함한 모든 에이전트의 최근 대화 일부를 Anthropic에 전송하며 Claude 사용량이 차감됩니다.** 설치 전에 [데이터 전송 범위와 설정](plugins/prompt-suggestions/OVERVIEW.ko.md)을 확인하세요.

```text
github:ribeKim/paseo-plugins:plugins/prompt-suggestions
```

**설정 → 플러그인 → Prompt suggestions**에서 추천 대상과 모델을 선택하세요. 두 번째 대화부터 다음 프롬프트 추천이 표시될 수 있습니다. Paseo 0.11.2 이상과 호스트에서 로그인한 Claude Code CLI가 필요합니다. 한국어는 Paseo 0.13부터 지원합니다.

## 터미널에서 설치하기

앱에서 설치했다면 이 단계는 건너뛰세요. 터미널을 쓴다면 Paseo 데몬이 실행되는 컴퓨터에서 아래 명령 중 필요한 것만 실행하세요. 어느 폴더에서 실행해도 됩니다.

**Git 그래프**

```sh
paseo plugin install github:ribeKim/paseo-plugins:plugins/git-graph
```

**작업 모드**

```sh
paseo plugin install github:ribeKim/paseo-plugins:plugins/work-modes
```

**프롬프트 추천**

```sh
paseo plugin install github:ribeKim/paseo-plugins:plugins/prompt-suggestions
```

`paseo plugin ls`에서 설치한 플러그인의 `STATUS`가 `running`이면 실행 중입니다. macOS에서 `paseo` 명령을 찾을 수 없다면 `/Applications/Paseo.app/Contents/Resources/bin/paseo`를 대신 사용하세요.

## 업데이트하기

GitHub에서 설치한 플러그인에 해당하는 명령을 실행하고 변경 내용을 확인하세요.

| 플러그인 | 업데이트 명령 |
| --- | --- |
| Git 그래프 | `paseo plugin update git-graph` |
| 작업 모드 | `paseo plugin update work-modes` |
| 프롬프트 추천 | `paseo plugin update prompt-suggestions` |

## 로컬 폴더나 ZIP으로 설치하기

GitHub에 직접 연결할 수 없는 호스트에서는 ZIP을 먼저 압축 해제하세요. 저장소를 이미 내려받았다면 `plugins` 안에서 원하는 플러그인 폴더를 찾으세요.

**설정 → 플러그인 → ⋯ → 소스에서 설치**를 열고 `paseo-plugin.json`이 들어 있는 폴더의 전체 경로를 입력합니다. Paseo가 이 폴더에서 직접 실행하므로 설치 후에도 폴더를 유지하세요.

## Plugins

| Plugin | What it does | Install |
| --- | --- | --- |
| [Git Graph](plugins/git-graph) | Explore branch history, compare commits, stage files or hunks, commit and sync. Requires Paseo 0.21.4 or later and Git. | [GitHub](plugins/git-graph/README.md#install) |
| [Work modes](plugins/work-modes) | Choose Plan, Debug, Multitask or Ask in the composer. Supports native Codex Plan and custom instructions. Requires Paseo 0.21.1 or later. | [GitHub](plugins/work-modes/README.md#install) |
| [Prompt suggestions](plugins/prompt-suggestions) | Suggests your next prompt after each agent turn. Requires the Claude Code CLI. | [GitHub](plugins/prompt-suggestions/README.md#install) · [Upstream npm](https://www.npmjs.com/package/paseo-prompt-suggestions) |

## Install

In **Settings → Plugins → ⋯ → Install from source**, paste the selected plugin's `github:` line above, including the `:plugins/` subdirectory. Select **Install**. Plugins run as your user on the host. Check the plugin and host before allowing it to run.

Prompt suggestions sends recent conversation excerpts from all agents to Anthropic by default. Review [what it sends](plugins/prompt-suggestions/README.md#what-it-sends-and-where) before installing.

The [terminal commands](#터미널에서-설치하기) work from any directory on the daemon host. Run `paseo plugin ls` to check for `running`. For offline installation, extract the ZIP on the host and enter the full path of the folder containing `paseo-plugin.json` in **Plugin source**. Keep the folder in place.

## Contributing

Issues and pull requests are welcome. Run the following from the repository root to install development dependencies and check the workspaces.

```sh
npm install
npm run typecheck
npm test
```

For a local plugin, reload the plugin after editing it, for example with `paseo plugin reload git-graph`. Add user-facing changes under `## [Unreleased]` in that plugin's `CHANGELOG.md`. Set the version at release time.

Run `npm run pack:plugins` to create a separate ZIP for each plugin in `dist/`, including `dist/git-graph.zip`. Packaging uses `zip` on macOS and Linux and `tar.exe` on Windows.
