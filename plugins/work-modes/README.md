# Work modes for Paseo

[한국어 사용 안내](OVERVIEW.ko.md) · [English guide](OVERVIEW.md)

Use the composer to choose Plan, Debug, Multitask or Ask before sending a message. Choose Agent to clear the selection. **Mode settings…** opens the same editor as **Settings → Plugins → Work modes**.

## Local install

Requires Paseo 0.21.1 or later on both the app and daemon, with trusted plugins enabled. From the repository root in PowerShell, run

```powershell
paseo plugin install (Resolve-Path .\plugins\work-modes).Path
paseo plugin ls work-modes
```

Paseo runs this local directory directly. After editing, run

```powershell
npm run typecheck -w paseo-work-modes
npm test -w paseo-work-modes
paseo plugin reload work-modes
```

## Behavior and data

The composer uses Codex's `plan_mode` option when native Plan is enabled. Other workflows use a removable text attachment for the next message. Saved notes apply to new selections and go to the selected model. Native Plan persists independently of attachments, including after disabling the plugin. To leave it, choose Agent or use Codex's Plan toggle.

Settings are shared by clients on this host. The server reads those settings to search the four modes by English or Korean name. The plugin makes no external requests, reads no project files, and does not change approval or sandbox settings. Ask is an instruction to the model. Multitask requests provider-supported parallel work and leaves the queue untouched.
