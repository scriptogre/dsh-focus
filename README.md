# dsh-focus

Keep three chats in focus across all workspaces on one DeepSeek Harness Web host.

## Parallel sessions limit

`dsh-focus-parallel-sessions-limit` adds three dots to the New session row.

- Send a message to claim a dot. Reading a chat does not claim one.
- The sidebar shows focused chats by default. Choose **Browse chats** for normal search, workspaces, and archive filters.
- Click the dots and check **Only show focused chats** to return. Your browser remembers the choice.
- Click the dots to open a chat or choose **Set aside**. This does not archive or delete the chat.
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
