# dsh-focus

Keep three chats in focus across all workspaces on one DeepSeek Harness Web host.

## Parallel sessions limit

`dsh-focus-parallel-sessions-limit` adds three dots to the New session row.

- Each filled dot is one focused chat. Sending a message fills a dot. Reading does not.
- The sidebar starts in **In focus**. Click the list icon for workspaces, search, and archive filters.
- Click the dots and choose **Show focused chats** to return. Your browser remembers the view.
- To free a dot, choose **Set aside** from the dots menu, then select a chat. This keeps its history.
- Wait for a running chat and its subagents to finish before setting it aside.
- At three, a fourth send is refused. Your draft stays in the composer. Nothing starts automatically.

Finishing a reply, closing a tab, or restarting DSH does not release a dot. Subagents share the parent chat’s dot.

## Install

Add this GitHub source in **Plugins** on DSH Web `0.3.0-rc.2`:

```text
github:scriptogre/dsh-focus
```

## Scope

The host stores only chat IDs and admission timestamps in DSH storage. No model calls, telemetry, or external services.

The guard wraps the host’s session prompt, subagent prompt, and slash command methods before inbox admission. It restores them on unload. DSH upgrades can change these methods.

The limit applies to interactive chats. It does not stop scheduled work, background processes, or other DSH hosts. Installation counts existing running chats up to three without stopping any work.

Run `node --test` from a DSH shell with `DSH_INSTALL_DIR` set to the CLI package directory.
