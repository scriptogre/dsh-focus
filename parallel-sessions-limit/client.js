window.__ModuleLoader__.load({
  id: 'dsh-focus',
  factory(require) {
    const { createElement: h, Fragment, useState, useRef, useEffect, useCallback, useId, useSyncExternalStore } = require('react')
    const name = 'dsh-focus-parallel-sessions-limit'
    const preference = 'dsh-focus.onlyFocused'
    function readPreference() {
      try { return localStorage.getItem(preference) !== 'false' } catch { return true }
    }

    function createChatList() {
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

    return {
      inject: ['slots', 'locale', 'uiWorkspace', 'contextMenus'],
      apply(ctx) {
        ctx.locale.register(name, {
          en: { title: 'In focus', aside: 'Set aside', busy: 'Running', empty: 'Send a message to add a chat.',
            only: 'Show focused chats', all: 'Show all chats', open: 'Open focused chat', pending: 'Waiting for you', unread: 'Unread', archived: 'Archived',
            unavailable: 'Could not load chats. Try again.',
            failed: 'Could not set this chat aside. Check if it is still running.', wait: 'Loading…' },
          zh: { title: '专注对话', aside: '搁置', busy: '运行中', empty: '发送消息即可添加对话。',
            only: '仅显示专注对话', all: '显示所有对话', open: '打开专注对话', pending: '等待回复', unread: '未读', archived: '已归档',
            unavailable: '无法加载对话，请重试。',
            failed: '无法搁置此对话，请检查它是否仍在运行。', wait: '加载中…' },
        })
        const t = ctx.locale.bind(name)
        const menus = ctx.contextMenus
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

          const [list] = useState(createChatList)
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
              const response = await fetch('/api/dsh-focus', { cache: 'no-store' })
              if (!response.ok) throw new Error()
              const next = await response.json()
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
