# dsh-focus

Keep three chats in focus and one task per chat in DeepSeek Harness Web.

## Components

- **Parallel sessions limit** keeps three focused chats.
- **Jev check** pauses clear side tasks.
- **Suggestions** shows a card on paused drafts. Each suggestion registers into it: Needed here, Suggest split, Capture, and New session.
- **Capture** saves suggested text to Todoist on the host.

## Parallel sessions limit

The dots beside New session show focus. Sending or running a command claims a slot; reading and scheduled work do not.
At three, a fourth send is refused. Set aside a chat from the menu, or archive it, to free a slot. Subagents share their parent's slot.

## One task per chat

Enable **One task per chat** in Jev settings. It starts off. Your first text request defines the task.
Before sending a follow-up, Jev checks whether it adds a separate task. Only clear separate work pauses the draft; uncertain or failed checks let it send. Commands and subagent chats skip the check.

Jev receives your first request and follow-ups. Files stay out of the check.

Paused drafts show:

- **Capture** saves the text to Todoist Inbox through the local `managing-tasks` helper.
- **New session** starts it in the same workspace if a slot is free; you stay in this chat.
- **Suggest split** previews a separate sentence when Jev finds one.
- **Needed here** sends the draft once without changing the task.

A failed action keeps the draft.

## Install

Add `github:scriptogre/dsh-focus` in **Plugins** on DSH Web `0.3.0-rc.2`.

## Scope

Focus stores slot IDs and timestamps in DSH storage. It wraps host send methods and Web `conversation.sendSession`, and restores them on unload. Recheck these wrappers after DSH upgrades.

The limit covers interactive chats on this host. It counts running chats on installation without stopping them.

Run `node --test` with `DSH_INSTALL_DIR` set to the CLI package directory.