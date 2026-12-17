# Git 그래프 · Git Graph for Paseo

Paseo 사이드바에서 브랜치 이력을 살펴보고, 두 커밋을 비교하고, 원하는 수정 구간만 골라 커밋할 수 있습니다.

## Paseo에서 설치하기

**설정 → 플러그인 → ⋯ → 소스에서 설치**를 열고 **플러그인 소스**에 아래 한 줄을 붙여넣으세요.

```text
github:ribeKim/paseo-plugins:plugins/git-graph
```

**설치**를 누르세요. 첫 실행 때 확인 창이 뜨면 **Git Graph**와 호스트 이름을 확인하고 신뢰하는 경우 **허용**을 누릅니다.

Paseo 앱과 데몬 모두 0.21.4 이상이어야 하며, 데몬이 실행되는 컴퓨터에 Git이 설치되어 있어야 합니다.

## 열기

왼쪽 사이드바 하단의 **Git 그래프**를 누르세요. 일정처럼 오른쪽에 전용 화면이 열립니다. 상단의 워크스페이스 이름을 누르면 프로젝트 이름, 브랜치 또는 경로로 다른 저장소를 찾을 수 있습니다.

![왼쪽 사이드바에서 연 Git 그래프와 워크스페이스 선택 버튼](assets/sidebar-ko.png)

항목이 보이지 않으면 **설정 → 사이드바 → 푸터 → Git 그래프**를 켜세요. 현재 워크스페이스 안에서는 **새 탭 → Git 그래프** 또는 명령 센터(`⌘K` / `Ctrl+K`)의 **Git 그래프 열기**로도 열 수 있습니다.

## 자주 쓰는 작업

| 하려는 작업 | 사용 방법 |
| --- | --- |
| 변경 파일을 폴더별로 보기 | **작업 트리 → 트리**에서 폴더를 눌러 접거나 펼칩니다. **목록**으로 바꾸면 각 파일의 경로가 함께 표시됩니다. |
| 브랜치 이력 보기 | 왼쪽 목록에서 브랜치를 선택합니다. 현재 작업 브랜치는 유지됩니다. |
| 브랜치 전환 | 상단의 현재 브랜치 이름을 누르고 전환할 브랜치를 선택합니다. |
| 두 커밋 비교 | 첫 번째 커밋을 선택하고 **비교**를 누른 뒤 두 번째 커밋을 선택합니다. |
| 파일 일부만 커밋 | **변경 사항**에서 파일을 열고 **이 구간 스테이징**을 누릅니다. 스테이징된 목록을 확인하고 요약을 입력한 다음 커밋합니다. |
| 원격에 반영 | **푸시**를 누르고 대상 원격 저장소와 브랜치를 확인합니다. |

![폴더별 변경 파일과 스테이징 상태](assets/worktree-ko.png)

[한국어 사용 안내](OVERVIEW.ko.md) · [English guide](OVERVIEW.md) · [변경 이력](CHANGELOG.md)

## 터미널에서 설치하기

앱에서 설치했다면 이 단계는 건너뛰세요. Paseo 데몬이 실행되는 컴퓨터에서 어느 폴더에서나 아래 명령을 실행할 수 있습니다.

```sh
paseo plugin install github:ribeKim/paseo-plugins:plugins/git-graph
paseo plugin ls git-graph
```

`STATUS`가 `running`이면 실행 중입니다. macOS에서 `paseo` 명령을 찾지 못한다면 아래 명령을 사용하세요.

```sh
/Applications/Paseo.app/Contents/Resources/bin/paseo plugin install github:ribeKim/paseo-plugins:plugins/git-graph
/Applications/Paseo.app/Contents/Resources/bin/paseo plugin ls git-graph
```

GitHub에서 설치한 버전은 `paseo plugin update git-graph`로 업데이트할 수 있습니다.

## ZIP으로 설치하기

`git-graph.zip`을 데몬이 실행되는 컴퓨터에 풀고 **소스에서 설치**에 `paseo-plugin.json`이 들어 있는 폴더의 전체 경로를 입력하세요. 설치 후에도 그 폴더를 유지하세요.

## Install

Open **Settings → Plugins → ⋯ → Install from source** and paste the following line into **Plugin source**.

```text
github:ribeKim/paseo-plugins:plugins/git-graph
```

Select **Install**. Check the plugin and host before allowing it to run. Both the Paseo app and daemon require version 0.21.4 or later. Git must be available on the daemon host. No manual checkout or build is required.

## Use

Select **Git Graph** at the bottom of the sidebar to open a dedicated screen. Use the workspace name at the top to change repositories. If the row is hidden, enable **Settings → Sidebar → Footer → Git Graph**.

For a tab in your current workspace, use **New tab → Git Graph** or search for **Open Git Graph** with `Cmd+K` or `Ctrl+K`. The branch list filters history. Select the current branch in the toolbar to switch branches.

Select **Changes** and use **Tree** to browse changed files by folder or **List** to show a flat list with paths. Open a file and stage whole files or individual text hunks. Review the index before committing. Push is a separate action. See the [English guide](OVERVIEW.md) for screenshots, shortcuts and limits.

## Data and limits

The daemon runs Git at the root of the working tree containing the workspace. A workspace in a subdirectory sees the whole repository. Git uses the host's identity, hooks, filters, signing and remote credentials. The plugin does not read agent conversations or send code to an AI service.

Configure Git to work without terminal prompts. Pull is fast-forward only. Resolve conflicts outside the panel and refresh.

## Development

For local development, install the plugin folder through **Install from source** and keep the folder in place. After installing workspace dependencies, run these commands from the repository root.

```sh
npm run typecheck -w paseo-git-graph
npm test -w paseo-git-graph
paseo plugin reload git-graph
npm run pack:plugins
```

Integration tests use disposable repositories and a local bare remote. The packaged plugin is `dist/git-graph.zip`.
