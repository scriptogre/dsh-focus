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

## Keep one task per chat

Enable **One task per chat** in Jev settings. It starts off. The three-chat limit works without Jev.

Your first text request defines the task. Focus checks follow-ups when you send them, including Queue and Steer.
Only a clear separate task pauses the draft.

- **Capture** saves the text to Todoist Inbox with the local `managing-tasks` helper.
- **New session** starts the text in the same workspace if a slot is free. You stay in this chat.
- **Suggest split** previews a separate sentence when Jev finds one. The rest stays unsent.
- **Needed here** sends this draft once. It keeps the original task.

Files stay in the composer when you move text. A failed transfer keeps the draft.

Jev sends the first request and follow-up text to its configured provider and records them locally.
Uncertain results, failed checks and texts over 8,000 characters pass through. Commands and subagent chats skip the check.

## Install

Add this GitHub source in **Plugins** on DSH Web `0.3.0-rc.2`:

```text
github:scriptogre/dsh-focus
```

## Scope

The slot limit stores chat IDs and admission timestamps in DSH storage.

Focus wraps session prompts, subagent prompts and slash commands on the host. The task check wraps `conversation.sendSession` in Web.
Unloading restores these methods. Check them after DSH upgrades.

The limit applies to interactive chats. It does not stop scheduled work, background processes, or other DSH hosts. Installation counts existing running chats up to three without stopping any work.

Run `node --test` from a DSH shell with `DSH_INSTALL_DIR` set to the CLI package directory.
