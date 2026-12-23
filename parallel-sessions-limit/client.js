window.__ModuleLoader__.load({
  id: 'dsh-focus',
  factory(require) {
    const { createElement: h, Fragment, useState, useRef, useEffect, useCallback, useId, useSyncExternalStore } = require('react')
    const name = 'dsh-focus-parallel-sessions-limit'
    const preference = 'dsh-focus.onlyFocused'
    function readPreference() {
      try { return localStorage.getItem(preference) !== 'false' } catch { return true }
    }

    function createStore() {
      let items = null
      const listeners = new Set()
      return {
        getSnapshot: () => items,
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        update(next) {
          if (JSON.stringify(items) === JSON.stringify(next)) return
          items = next
          for (const listener of listeners) listener()
        },
      }
    }

    const icons = {
      all: 'M6 4h8M6 8h8M6 12h8M2 4h.3M2 8h.3M2 12h.3',
      only: 'M6 2H4a2 2 0 0 0-2 2v2m8-4h2a2 2 0 0 1 2 2v2M2 10v2a2 2 0 0 0 2 2h2m4 0h2a2 2 0 0 0 2-2v-2M6 8a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
      aside: 'M7 3H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h3M6 8h8m-3-3 3 3-3 3',
      open: 'M5 12l-3 2V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5Z',
    }
    function renderIcon(key) {
      return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: icons[key] }))
    }

    const css = `
      .dsf-row { display:flex; flex:1; min-width:0; align-items:center; border-radius:10px;
        background:var(--dsw-alias-bg-layer-1); }
      .dsf-row [data-slot-children="sidebar.session.action"] { flex:1; min-width:0; }
      .dsf-dots, .dsf-switch { display:flex; align-items:center; justify-content:center; gap:3px; cursor:pointer;
        width:32px; height:32px; border:0; border-radius:7px; padding:0; background:transparent;
        color:var(--dsw-alias-label-secondary); }
      .dsf-row .dsf-dots { margin-inline-end:4px; }
      .dsf-dots span { box-sizing:border-box; width:5px; height:5px; border-radius:50%; border:1px solid currentColor; }
      .dsf-dots span[data-filled=true] { background:currentColor; }
      .dsf-dots:hover, .dsf-dots[aria-expanded=true], .dsf-switch:hover { color:var(--dsw-alias-label-primary);
        background:var(--dsw-alias-bg-layer-2); }
      .dsf-list { min-width:0; color:var(--dsw-alias-label-primary); font-size:14px; }
      .dsf-list header { display:flex; align-items:center; justify-content:space-between; min-height:36px;
        padding-inline-start:var(--dsh-sidebar-row-padding); font-size:13px; font-weight:500; color:var(--dsw-alias-label-secondary); }
      .dsf-chat { display:flex; align-items:center; gap:9px; width:100%; min-height:36px; text-align:start;
        background:transparent; color:inherit; font:inherit; cursor:pointer; border:0;
        padding:7px var(--dsh-sidebar-row-padding); border-radius:8px; }
      .dsf-list p { margin:6px var(--dsh-sidebar-row-padding); font-size:13px; }
      .dsf-chat:enabled:hover, .dsf-chat[aria-current=true] { background:var(--dsw-alias-bg-layer-2); }
      .dsf-dots:focus-visible, .dsf-list button:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:-2px; }
      .dsf-chat span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
      .dsf-chat:disabled { color:var(--dsw-alias-label-secondary); cursor:default; }
      .dsf-chat::before { content:''; flex:none; width:6px; height:6px; border-radius:50%; }
      .dsf-chat[data-status=busy]::before { box-sizing:border-box; border:1px solid currentColor; }
      .dsf-chat[data-status=pending]::before { background:currentColor; border-radius:1px; transform:rotate(45deg); }
      .dsf-chat[data-status=unread]::before { background:var(--dsw-alias-brand-primary); }
    `
    const taskCss = `
      .dsf-task { margin-block:0 8px; padding:10px 12px 12px; border-radius:var(--dsw-radius-panel);
        background:var(--dsw-alias-bg-layer-1); border:1px solid var(--dsw-alias-border-l2);
        color:var(--dsw-alias-label-primary); font-size:14px; }
      .dsf-task header, .dsf-task footer { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; }
      .dsf-task header { justify-content:space-between; margin-block-end:6px; font-weight:500; }
      .dsf-task button { border:0; color:inherit; font:inherit; background:none; cursor:pointer; padding:0; }
      .dsf-task button:disabled { opacity:.5; cursor:default; }
      .dsf-task button:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
      .dsf-task header button, .dsf-task footer { font-size:13px; font-weight:400; color:var(--dsw-alias-label-secondary); }
      .dsf-task header button, .dsf-task footer button { min-height:32px; }
      .dsf-task header button:hover, .dsf-task footer button:hover { text-decoration:underline; }
      .dsf-task p { margin:0 0 8px; overflow:auto; overflow-wrap:anywhere; max-height:5em; white-space:pre-wrap; }
      .dsf-choices { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
      .dsf-choices button { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:4px 7px;
        border:1px solid var(--dsw-alias-border-l2); border-radius:var(--dsw-radius-md); min-height:48px;
        padding:6px; font-weight:500; overflow-wrap:anywhere; background:var(--dsw-alias-bg-layer-2); }
      .dsf-choices button:enabled:hover { border-color:var(--dsw-alias-label-secondary); }
      .dsf-choices small { color:var(--dsw-alias-label-secondary); font-size:12px; }
    `

    return {
      inject: ['slots', 'locale', 'uiWorkspace', 'contextMenus', 'conversation', 'sessions'],
      apply(ctx) {
        ctx.locale.register(name, {
          en: { title: 'In focus', aside: 'Set aside', busy: 'Running', empty: 'Send a message to add a chat.',
            only: 'Show focused chats', all: 'Show all chats', open: 'Open focused chat', pending: 'Waiting for you', unread: 'Unread', archived: 'Archived',
            separate: 'Separate task?', needed: 'Needed here', split: 'Suggest split', whole: 'Use whole draft',
            sendOnce: 'Send this once without changing the task.',
            move: 'Move only this part?', capture: 'Capture', start: 'New session', captured: 'Saved to Todoist Inbox.',
            started: 'Started in a new session.', full: 'All three sessions are in use. Set one aside to start another.',
            textOnly: 'Text only. Files stay here.', unchecked: 'Focus check unavailable. Sending without it.',
            captureError: 'Could not confirm capture. Check Todoist before retrying.', startError: 'Could not confirm the new session. Check the sidebar.',
            unavailable: 'Could not load chats. Try again.',
            failed: 'Could not set this chat aside. Check if it is still running.', wait: 'Loading…' },
          zh: { title: '专注对话', aside: '搁置', busy: '运行中', empty: '发送消息即可添加对话。',
            only: '仅显示专注对话', all: '显示所有对话', open: '打开专注对话', pending: '等待回复', unread: '未读', archived: '已归档',
            separate: '这是另一项任务吗？', needed: '本任务需要', split: '建议拆分', whole: '使用整条消息',
            sendOnce: '仅发送这一次，不改变原任务。',
            move: '仅移出这部分？', capture: '收集', start: '新建对话', captured: '已保存到 Todoist 收件箱。',
            started: '已在新对话中启动。', full: '三个名额已用完。请先搁置一个对话。',
            textOnly: '仅移出文字，文件留在此处。', unchecked: '暂时无法检查任务范围，直接发送。',
            captureError: '无法确认保存结果。重试前请检查 Todoist。', startError: '无法确认是否已启动，请查看侧栏。',
            unavailable: '无法加载对话，请重试。',
            failed: '无法搁置此对话，请检查它是否仍在运行。', wait: '加载中…' },
        })
        const t = ctx.locale.bind(name)
        const menus = ctx.contextMenus
        const count = createStore()
        const holds = new WeakMap()

        async function fetchChats() {
          const response = await fetch('/api/dsh-focus', { cache: 'no-store' })
          if (!response.ok) throw new Error(t('unavailable'))
          const chats = await response.json()
          count.update(chats.length)
          return chats
        }

        async function requestTask(action, id, text, signal) {
          const response = await fetch('/api/dsh-focus/task', {
            method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, id, text }),
          })
          if (action === 'check' && [204, 404].includes(response.status)) return null
          if (!response.ok) throw new Error('Focus request failed')
          return response.json()
        }

        // DSH 0.3 funnels both Queue and Steer through this sink. A quiet refusal preserves the entire draft.
        const service = ctx.conversation[Symbol.for('cordis.original')] ?? ctx.conversation
        const send = service.sendSession
        async function checkBeforeSend(session, text, attachments, mode, signal, accept) {
          const submit = () => send.call(this, session, text, attachments, mode, signal, accept)
          const { sessionId, blank, subagent } = session.getSnapshot()
          if (blank || subagent || !text.trim()) return submit()
          const shell = service.input.for(ctx.sessions.scope(sessionId))
          const { draft, draftRev, occurrences } = shell.state.getSnapshot()
          if (!draft.trim() || draft.length > 8000) return submit()
          const held = holds.get(shell)
          if (held?.revision === draftRev) {
            if (!held.once || held.busy.getSnapshot()) return { kind: 'error' }
            holds.delete(shell)
            return submit()
          }
          holds.delete(shell)
          let result
          try {
            result = await requestTask('check', sessionId, draft, AbortSignal.any([signal, AbortSignal.timeout(3500)]))
          } catch {
            if (!signal.aborted) shell.notify('info', t('unchecked'))
          }
          if (signal.aborted || shell.state.getSnapshot().draftRev !== draftRev) return { kind: 'error' }
          if (!result) return submit()
          const split = draft === text && !occurrences.length ? result.split : null
          holdDraft(shell, sessionId, draftRev, mode, draft, split)
          return { kind: 'error' }
        }
        if (typeof send === 'function') ctx.effect(() => {
          const previous = Object.getOwnPropertyDescriptor(service, 'sendSession')
          Object.defineProperty(service, 'sendSession', { configurable: true, writable: true, value: checkBeforeSend })
          return () => {
            if (service.sendSession !== checkBeforeSend) return
            if (previous) Object.defineProperty(service, 'sendSession', previous)
            else delete service.sendSession
          }
        })

        async function startSession(workspaceId, text) {
          if ((await fetchChats()).length >= 3) throw new Error(t('full'))
          const id = await ctx.sessions.create({ workspaceId })
          const ref = ctx.sessions.retain(id, { source: 'controllerOperation' })
          try {
            const { session } = await ref.ready
            const result = await session.prompt([{ type: 'text', text }], 'queue')
            if (!result.ok) throw new Error(t('startError'))
          } finally {
            ref.release()
          }
        }

        function holdDraft(shell, id, revision, mode, draft, split) {
          const busy = createStore()
          const task = { revision, busy, split, move, sendOnce }
          holds.set(shell, task)

          function isCurrent() {
            const state = shell.state.getSnapshot()
            return holds.get(shell) === task && state.draftRev === revision && state.phase === 'plain'
          }
          function sendOnce() {
            if (!isCurrent() || busy.getSnapshot()) return
            task.once = true
            shell.submit(mode)
          }
          async function move(action, workspace, preview) {
            if (!isCurrent() || busy.getSnapshot()) return
            busy.update(action)
            const part = preview && split
            const text = part ? draft.slice(part.start, part.end).trim() : draft
            try {
              if (action === 'capture') {
                const result = await requestTask(action, id, text, AbortSignal.timeout(20000))
                if (!result.captured) throw new Error()
              } else await startSession(workspace, text)
              if (isCurrent()) {
                holds.delete(shell)
                shell.setDraft(part ? (draft.slice(0, part.start) + draft.slice(part.end)).trim() : '')
              }
              shell.notify('info', t(action === 'capture' ? 'captured' : 'started'))
            } catch {
              shell.notify('error', t(action === 'capture' ? 'captureError' : 'startError'))
            } finally {
              busy.update(null)
            }
          }
        }

        function TaskCard({ task, input, id, useWorkspaces }) {
          const workspace = useWorkspaces(s => s.items.find(w => w.sessionIds.includes(id))?.workspaceId)
          const used = useSyncExternalStore(count.subscribe, count.getSnapshot)
          const busy = useSyncExternalStore(task.busy.subscribe, task.busy.getSnapshot)
          const [preview, setPreview] = useState(false)
          const split = preview && task.split
          useEffect(() => { void fetchChats().catch(() => count.update(null)) }, [])

          const todoist = h('svg', { width: 19, height: 19, viewBox: '0 0 24 24', 'aria-hidden': true },
            h('rect', { width: 24, height: 24, rx: 5, fill: '#e44332' }),
            h('path', { d: 'M1 6l6 3.4L19 3M1 11l6 3.4L19 8M1 16l6 3.4L19 13', stroke: 'white', strokeWidth: 1.8, fill: 'none' }))
          const locked = used == null || used >= 3
          return h('section', { className: 'dsf-task', 'aria-label': t('separate'), 'aria-busy': Boolean(busy) },
            h('style', null, taskCss),
            h('header', null, h('span', { role: 'status' }, t(split ? 'move' : 'separate')),
              h('button', { type: 'button', disabled: !!busy, title: t('sendOnce'), onClick: task.sendOnce }, t('needed'))),
            split && h('p', null, input.draft.slice(split.start, split.end).trim()),
            h('div', { className: 'dsf-choices' },
              h('button', { type: 'button', disabled: !!busy, onClick: () => task.move('capture', workspace, preview), 'aria-label': `Todoist: ${t('capture')}` },
                todoist, t(busy === 'capture' ? 'wait' : 'capture')),
              h('button', { type: 'button', disabled: !!busy || locked, onClick: () => task.move('start', workspace, preview),
                title: locked ? t(used == null ? 'unavailable' : 'full') : undefined },
                t(busy === 'start' ? 'wait' : 'start'), h('small', null, used == null ? '…' : `${used}/3`))),
            (task.split || input.attachmentIds.length > 0) && h('footer', null,
              task.split && h('button', { type: 'button', disabled: !!busy, onClick: () => setPreview(!preview) }, t(preview ? 'whole' : 'split')),
              input.attachmentIds.length > 0 && t('textOnly')))
        }

        const dock = 'conversation.input.dock'
        ctx.slots.inject(dock, () => ctx.slots.register({
          name: dock, id: name, order: 30,
          inject: id => ({ getTask() {
            const scope = ctx.sessions.scope(id)
            return scope && holds.get(service.input.for(scope))
          } }),
        }, ({ session, input, useWorkspaces, getTask }) => {
          if (input.phase !== 'plain') return null
          const task = getTask()
          if (!task || task.revision !== input.draftRev) return null
          return h(TaskCard, { key: `${session.sessionId}:${input.draftRev}`, task, input, id: session.sessionId, useWorkspaces })
        }))

        function getTitle(session, chat, index, archived) {
          const title = session?.title || `${session?.displayTitle || new Date(chat.since).toLocaleString()} · ${index + 1}`
          return archived ? `${t('archived')}: ${title}` : title
        }

        for (const key of Object.keys(icons)) {
          ctx.slots.inject('contextMenu.icon', () => ctx.slots.register(
            { name: 'contextMenu.icon', key: `${name}.${key}` }, () => renderIcon(key)))
        }

        function ShowChats({ list, browse, useSessions, useSessionStatus, useContextMenu }) {
          const chats = useSyncExternalStore(list.subscribe, list.getSnapshot)
          const byId = useSessions(s => s.byId)
          const statuses = useSessionStatus(s => s)
          const { getTriggerProps } = useContextMenu()
          return h('nav', { className: 'dsf-list', 'aria-label': t('title') },
            h('header', null, t('title'), h('button', { type: 'button', className: 'dsf-switch',
              onClick: browse, title: t('all'), 'aria-label': t('all') }, renderIcon('all'))),
            !chats ? h('p', null, t('wait')) : !chats.length ? h('p', null, t('empty')) :
              chats.map(chat => {
                const session = byId[chat.id]
                const { label, archived: disabled } = chat
                const state = statuses.get(chat.id)
                const status = state?.pendingInteraction ? 'pending' : state?.running ? 'busy' : state?.completionUnread ? 'unread' : null
                const caption = status ? `${label}, ${t(status)}` : label
                return h('button', {
                  ...getTriggerProps({ kind: 'session', value: { sessionId: chat.id, displayTitle: label } }),
                  key: chat.id, type: 'button', className: 'dsf-chat', title: caption, disabled, 'data-status': status,
                  'aria-current': session?.retainedBy.mainView > 0, 'aria-label': caption,
                  onClick: () => ctx.uiWorkspace.openSession(chat.id),
                }, h('span', null, label))
              }))
        }

        function ShowFocus({ wide, children, useSessions, useWorkspaces }) {
          const opener = useId()
          const trigger = useRef(null)
          const expanded = useSyncExternalStore(menus.opener.subscribe, () => menus.opener.getSnapshot() === opener)
          const [chats, setChats] = useState(null)
          const [unavailable, setUnavailable] = useState(false)
          const [onlyFocused, setOnlyFocused] = useState(readPreference)
          const sequence = useRef(0)
          const running = useSessions(s => s.ids.filter(id => s.byId[id]?.running).join(','))
          const byId = useSessions(s => s.byId)
          const archived = useWorkspaces(s => s.archivedSessionIds)
          const count = chats?.length
          const title = unavailable ? t('unavailable') : count == null ? t('wait') : `${t('title')} · ${count}/3`

          const changeFilter = useCallback(enabled => {
            setOnlyFocused(enabled)
            try { localStorage.setItem(preference, String(enabled)) } catch { /* Keep the tab preference without browser storage. */ }
          }, [])

          const [list] = useState(createStore)
          useEffect(() => {
            list.update(chats?.map((chat, i) => {
              const hidden = archived.includes(chat.id)
              return { ...chat, archived: hidden, label: getTitle(byId[chat.id], chat, i, hidden) }
            }) ?? null)
          }, [list, chats, archived, byId])

          // Leave DSH's workspace browser registered underneath. Restore it on collapse, failure or opt-out.
          const filtered = wide && onlyFocused && !unavailable
          useEffect(() => {
            if (!filtered) return
            function browse() {
              trigger.current?.focus()
              changeFilter(false)
            }
            const slot = 'sidebar.workspaces'
            return ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, priority: -1 },
              props => h(ShowChats, { ...props, list, browse })))
          }, [filtered, list, changeFilter])

          const refresh = useCallback(async () => {
            const current = ++sequence.current
            try {
              const next = await fetchChats()
              if (sequence.current === current) {
                setChats(next)
                setUnavailable(false)
              }
            } catch {
              if (sequence.current === current) setUnavailable(true)
            }
          }, [])

          useEffect(() => { refresh() }, [running, refresh])
          useEffect(() => {
            window.addEventListener('focus', refresh)
            return () => {
              window.removeEventListener('focus', refresh)
              sequence.current++
            }
          }, [refresh])

          const setAside = useCallback(async ({ id, since }) => {
            try {
              const response = await fetch('/api/dsh-focus', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, since }),
              })
              if (!response.ok) throw new Error(t('failed'))
            } finally {
              refresh()
            }
          }, [refresh])

          const kind = name + opener
          useEffect(() => menus.register({
            id: name, target: kind, order: 0,
            observe: () => [list],
            resolve({ focused, showList }) {
              const items = list.getSnapshot()
              const mode = focused ? 'all' : 'only'
              const actions = [{ id: mode, label: t(mode), icon: { key: `${name}.${mode}` }, run: () => changeFilter(!focused) }]
              if (!items?.length) return actions
              if (!showList) actions.push({
                id: 'open', label: t('open'), icon: { key: `${name}.open` },
                children: items.map(({ id, label, archived }) => ({ id, label, disabled: archived, run: () => ctx.uiWorkspace.openSession(id) })),
              })
              actions.push({
                id: 'aside', label: t('aside'), icon: { key: `${name}.aside` },
                children: items.map(chat => ({ id: chat.id, label: chat.busy ? `${t('busy')}: ${chat.label}` : chat.label,
                  disabled: chat.busy, failureLabel: t('failed'), run: () => setAside(chat) })),
              })
              return actions
            },
          }), [kind, list, changeFilter, setAside])

          function openMenu(event) {
            event.stopPropagation()
            if (menus.opener.getSnapshot() === opener) return menus.close()
            const { left, bottom } = event.currentTarget.getBoundingClientRect()
            menus.open({ kind, value: { focused: onlyFocused, showList: filtered } }, { x: left, y: bottom }, { opener })
            refresh()
          }

          const dots = h('button', { type: 'button', className: 'dsf-dots', ref: trigger, title,
            'aria-label': title, 'aria-haspopup': 'menu', 'aria-expanded': expanded,
            onPointerDown: event => event.stopPropagation(), onClick: openMenu,
          }, [0, 1, 2].map(i => h('span', { key: i, 'aria-hidden': true, 'data-filled': i < count })))

          return h(Fragment, null,
            h('style', null, css),
            wide ? h('div', { className: 'dsf-row' }, children, dots) : h(Fragment, null, children, dots))
        }

        const slot = 'sidebar.session.action'
        ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: name }, ShowFocus))
      },
    }
  },
})
