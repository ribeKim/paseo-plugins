# Work modes

Choose **Agent** next to the sliders icon in the composer, then pick a workflow. On phones and narrow windows, look for **Work modes** in the overflow menu.

| Mode | What happens |
| --- | --- |
| Plan | Switches Codex to its built-in planning workflow until approval or exit. Other providers get a request to inspect the code and propose a plan before editing. |
| Debug | Asks for reproduction, evidence, a minimal fix and regression checks. |
| Multitask | Asks for parallel subagents on independent tasks, integration and verification. Falls back to sequential work when needed. |
| Ask | Requests a read-only answer grounded in the code. |
| Agent | Clears mode attachments and turns off Codex Plan. |

Except for built-in Codex Plan, instructions apply to the next message. The composer shows a removable text attachment. Pick **Mode settings…** to disable native Plan integration, request up to two, three or four concurrent subagents, or save extra instructions per mode. Reselect a mode to update an existing attachment. Picking from the attachment menu always adds a one-message instruction and leaves native Plan unchanged.

Requires Paseo 0.21.1 or later on the app and daemon. No additional accounts or keys are needed. The plugin reads the provider, Plan option, its own attachments and host settings. It sends selected instructions to the conversation's model with your message. Keep secrets out of shared settings.

Ask leaves write permissions unchanged. Parallelism depends on provider capabilities, permissions and task structure. It can increase token usage. The plugin does not launch sessions or change Paseo's queue.
