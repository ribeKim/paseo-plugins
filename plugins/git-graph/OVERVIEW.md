# Git Graph

Open **New tab → Git Graph** in a Git workspace, or search for **Open Git Graph** in the Command Center. Inspect branches, compare commits and prepare a commit in the same tab. Narrow panels use separate tabs for branches, history and details.

![Commit graph and working tree](assets/history.png)

## Explore history

Choose a local branch, remote branch or tag on the left to view its history. Select **All branches** to restore the full graph. To check out a branch, use the current branch name in the toolbar and confirm the switch.

Lines connect commits to their parents. A hollow circle marks a merge. A dashed circle represents the working tree. Select a commit to inspect its message, references and changed files. Choose a parent hash on a merge to change the diff base. To compare any two commits, select the first, press **Compare**, then select the second. The arrow button swaps the direction.

Press `Cmd+F` or `Ctrl+F` to search titles, authors, hashes and references. Use `J` and `K` to move through the results and `Esc` to leave a diff or clear a search. History loads in pages of 150 commits. Each search request scans up to 2,500 commits and returns up to 150 matches. Use **Search older commits** to continue.

## Prepare a commit

![Side-by-side diff with hunk controls](assets/diff.png)

1. Open **Changes** and select a file. Wide panes offer side-by-side and unified diffs. A partially staged file appears in both lists, with a different diff in each.
2. Use the **+** or **−** beside a file to stage or unstage it. For edits to ordinary text files, use **Stage hunk** or **Unstage hunk** to pick part of a file.
3. Check the staged list, enter a summary and optional description, and press **Commit to** followed by your branch name. Git commits the index. Push is a separate action.

## Branches and remotes

Create a branch from a commit, track a remote branch, merge a branch into the current one or cherry-pick an individual commit. Stashing saves tracked changes and untracked files. Applying a stash keeps it in the list.

Fetch updates remote-tracking information. Pull requires a fast-forward. Push sends the current branch to the destination shown in the confirmation and sets its upstream on first push. The panel has no force push, discard or history rewrite actions. If a merge, cherry-pick or stash application conflicts, resolve it in your editor and Git, then refresh the panel.

## Requirements and data

The app and daemon need Paseo 0.21.4 or later. Git must be on the daemon host's PATH. Configure your Git identity and any required remote credentials or signing tools on that host. There is no additional account or plugin API key. Complete interactive authentication outside the plugin.

The panel operates on the full Git working tree containing the workspace, including when the workspace is a subdirectory. The daemon runs Git as the host user and returns branch, history, stash, file status and requested diff data to the connected Paseo client. Remote actions use the repository's configured remotes. Host Git hooks and filters may run. The plugin does not send repository contents to a separate analytics service or AI model.

Working tree status refreshes about every 15 seconds and on manual refresh. File previews stop at 192 KiB or 2,500 lines. Use whole-file staging for binary, truncated, new, deleted, renamed or mode-changing files.
