# Work modes for Paseo

[설치 방법](#install) · [한국어 사용 안내](OVERVIEW.ko.md) · [English guide](OVERVIEW.md)

Use the composer to choose Plan, Debug, Multitask or Ask before sending a message. Choose Agent to clear the selection. **Mode settings…** opens the same editor as **Settings → Plugins → Work modes**.

## Install

Paseo 앱과 데몬 0.21.1 이상에서 **설정 → 플러그인 → ⋯ → 소스에서 설치**를 엽니다. **플러그인 소스**에 아래 주소를 붙여넣고 **설치**를 누르세요. 실행 확인 창에서 **Work modes**를 허용하면 입력창의 **일반** 메뉴에서 모드를 고를 수 있습니다.

Requires Paseo 0.21.1 or later on both the app and daemon, with trusted plugins enabled. Open **Settings → Plugins → ⋯ → Install from source**, paste the following into **Plugin source** and select **Install**.

```text
github:ribeKim/paseo-plugins:plugins/work-modes
```

Or install from the command line on the daemon host and check that the status is `running`.

```sh
paseo plugin install github:ribeKim/paseo-plugins:plugins/work-modes
paseo plugin ls work-modes
```

Use `paseo plugin update work-modes` to review and apply Git updates.

## Local install

`work-modes.zip`을 받은 경우 호스트에 압축을 풀고, **플러그인 소스**에 `paseo-plugin.json`이 들어 있는 폴더의 절대 경로를 입력하세요. 설치 후에도 이 폴더를 유지하세요.

If you have `work-modes.zip`, extract it on the daemon host. Paste the absolute path of the folder containing `paseo-plugin.json` into **Plugin source**. Keep that folder in place while the plugin is installed.

For a local checkout, run these commands from the repository root on the daemon host.

```sh
paseo plugin install ./plugins/work-modes
paseo plugin ls work-modes
```

Paseo runs this local directory directly. After editing, run

```sh
npm run typecheck -w paseo-work-modes
npm test -w paseo-work-modes
paseo plugin reload work-modes
```

## Behavior and data

The composer uses Codex's `plan_mode` option when native Plan is enabled. Other workflows use a removable text attachment for the next message. Saved notes apply to new selections and go to the selected model. Native Plan persists independently of attachments, including after disabling the plugin. To leave it, choose Agent or use Codex's Plan toggle.

Settings are shared by clients on this host. The server reads those settings to search the four modes by English or Korean name. The plugin makes no external requests, reads no project files, and does not change approval or sandbox settings. Ask is an instruction to the model. Multitask requests provider-supported parallel work and leaves the queue untouched.
