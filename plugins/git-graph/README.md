# Git Graph for Paseo

[한국어 사용 안내](OVERVIEW.ko.md) · [English guide](OVERVIEW.md) · [Changelog](CHANGELOG.md)

Git 그래프에서 브랜치와 커밋을 탐색하고, 파일이나 수정 구간을 선택해 커밋할 수 있습니다. 워크스페이스에서 **새 탭 → Git 그래프** 또는 **⌘K / Ctrl+K → Git 그래프 열기**를 선택하세요.

![Git Graph in a Paseo workspace](assets/history.png)

## Install

Paseo 앱과 데몬 0.21.4 이상, 데몬 호스트에 설치된 Git CLI가 필요합니다. **설정 → 플러그인 → ⋯ → 소스에서 설치**에서 `paseo-plugin.json`이 들어 있는 `git-graph` 폴더의 절대 경로를 입력하세요. ZIP을 받았다면 먼저 데몬 호스트에 압축을 풀고 설치 후에도 해당 폴더를 유지하세요. 첫 실행 때 이름과 호스트를 확인하고 신뢰하는 경우 **허용**을 선택합니다.

Both the Paseo app and daemon must be at least 0.21.4. Enable trusted plugins on the intended host. In **Settings → Plugins → ⋯ → Install from source**, enter the absolute path to the extracted `git-graph` directory. Keep that directory in place. No build or dependency installation is needed to run the plugin.

From the repository root on the daemon host, you can also run

```sh
paseo plugin install "$PWD/plugins/git-graph"
paseo plugin ls git-graph
```

Check that the status is `running`. On macOS, the bundled CLI is available at `/Applications/Paseo.app/Contents/Resources/bin/paseo`.

## Use

Open **New tab → Git Graph**, or search for **Open Git Graph** with `Cmd+K` or `Ctrl+K`. The branch list filters the graph. The current branch in the toolbar opens the checkout picker.

Select **Changes**, open a file, and stage whole files or individual text hunks. Use the commit button to commit the index. A new branch, switch, merge, cherry-pick, stash or remote operation opens a confirmation first.

![Review individual changes in a split diff](assets/diff.png)

## Data and limits

The daemon runs Git from the workspace's working tree root. Even a workspace in a subdirectory sees the whole repository. Git uses the host's identity, hooks, filters, signing and remote credentials. Fetch, pull and push use the named remote. The plugin does not request access to agent conversations or send code to an AI service.

Configure Git to work without terminal prompts. Pull is fast-forward only. If conflicts occur, finish the Git operation outside the panel and refresh. The [guide](OVERVIEW.md) covers preview limits, search and shortcuts.

## Development

Run these from the repository root after installing workspace dependencies.

```sh
npm run typecheck -w paseo-git-graph
npm test -w paseo-git-graph
paseo plugin reload git-graph
npm run pack:plugins
```

Integration tests operate on disposable repositories and a local bare remote. The packaged plugin is `dist/git-graph.zip`.
