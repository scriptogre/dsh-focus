window.__ModuleLoader__.load({
  id: 'dsh-focus',
  factory(require) {
    const { createElement: h, Fragment, useState, useRef, useEffect, useCallback, useId } = require('react')
    const name = 'dsh-focus-parallel-sessions-limit'
    const preference = 'dsh-focus.onlyFocused'
    function readPreference() {
      try { return localStorage.getItem(preference) !== 'false' } catch { return true }
    }

    function getTitle(session, chat, index) {
      return session?.title || `${session?.displayTitle || new Date(chat.since).toLocaleString()} · ${index + 1}`
    }

    const css = `
      .dsf-row { display:flex; flex:1; min-width:0; align-items:center; border-radius:10px;
        background:var(--dsw-alias-bg-layer-1); }
      .dsf-row [data-slot-children="sidebar.session.action"] { flex:1; min-width:0; }
      .dsf-dots, .dsf-menu button { border:0; background:transparent; color:inherit; font:inherit;
        border-radius:7px; cursor:pointer; padding:6px; }
      .dsf-dots { display:flex; align-items:center; justify-content:center; gap:4px; min-height:32px;
        padding:0 5px; color:var(--dsw-alias-label-secondary); }
      .dsf-row .dsf-dots { padding:0 10px; }
      .dsf-dots[data-full=true] { color:var(--dsw-alias-state-warn-primary); }
      .dsf-dots span { box-sizing:border-box; width:6px; height:6px; border-radius:50%; border:1px solid currentColor; }
      .dsf-dots span[data-filled=true] { background:currentColor; }
      .dsf-dots:hover, .dsf-menu button:enabled:hover { background:var(--dsw-alias-bg-layer-2); }
      .dsf-dots:focus-visible, .dsf-menu button:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); }
      .dsf-menu { box-sizing:border-box; position:fixed; inset:auto; margin:0; padding:8px; width:min(312px, 100vw - 16px);
        max-height:calc(100dvh - 16px); overflow:auto; background:var(--dsw-alias-bg-overlay);
        color:var(--dsw-alias-label-primary); border:1px solid var(--dsw-alias-border-l1); border-radius:12px;
        box-shadow:0 4px 18px var(--dsw-alias-border-l1); font:inherit; font-size:13px; }
      .dsf-menu header { padding:5px 6px; font-weight:600; }
      .dsf-menu p { margin:4px 6px; color:var(--dsw-alias-label-secondary); }
      .dsf-menu section { display:flex; gap:8px; align-items:center; }
      .dsf-menu button { min-height:34px; }
      .dsf-menu .dsf-title { flex:1; text-align:start; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
      .dsf-menu .dsf-aside { flex:none; color:var(--dsw-alias-label-secondary); font-size:12px; }
      .dsf-menu button:disabled { cursor:default; }
      .dsf-filter { display:flex; align-items:center; gap:8px; padding:9px 6px 3px; margin-top:5px;
        border-top:1px solid var(--dsw-alias-border-l1); cursor:pointer; }
      .dsf-filter input { margin:0; accent-color:var(--dsw-alias-brand-primary); }
      .dsf-list { min-width:0; color:var(--dsw-alias-label-primary); font-size:14px; }
      .dsf-list header { display:flex; align-items:center; justify-content:space-between; min-height:36px;
        padding-inline-start:var(--dsh-sidebar-row-padding); font-size:13px; font-weight:600; }
      .dsf-list button { background:transparent; color:inherit; font:inherit; cursor:pointer; border:0;
        padding:7px var(--dsh-sidebar-row-padding); border-radius:8px; }
      .dsf-list header button, .dsf-list p { font-size:12px; font-weight:400; color:var(--dsw-alias-label-secondary); }
      .dsf-list p { margin:6px var(--dsh-sidebar-row-padding); }
      .dsf-list button:hover, .dsf-list button[aria-current=true] { background:var(--dsw-alias-bg-layer-2); }
      .dsf-list button:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:-2px; }
      .dsf-chat { display:flex; align-items:center; gap:9px; width:100%; min-height:36px; text-align:start; }
      .dsf-chat span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
      .dsf-chat:disabled, .dsf-menu .dsf-title:disabled { color:var(--dsw-alias-label-secondary); cursor:default; }
      .dsf-chat::before { content:''; flex:none; width:6px; height:6px; border-radius:50%; }
      .dsf-chat[data-status=busy]::before { background:var(--dsw-alias-state-success-primary); }
      .dsf-chat[data-status=pending]::before { background:var(--dsw-alias-state-warn-primary); border-radius:1px; transform:rotate(45deg); }
      .dsf-chat[data-status=unread]::before { background:var(--dsw-alias-brand-primary); }
    `

    return {
      inject: ['slots', 'locale', 'uiWorkspace'],
      apply(ctx) {
        ctx.locale.register(name, {
          en: { title: 'Chats in focus', aside: 'Set aside', busy: 'Running', empty: 'Send a message to add a chat.',
            only: 'Only show focused chats', browse: 'Browse chats', pending: 'Waiting for you', unread: 'Unread', archived: 'Archived',
            full: 'Set one aside before starting another.', allBusy: 'Wait for a chat to finish, then set it aside.',
            unavailable: 'Could not load chats. Try again.',
            failed: 'Could not set this chat aside. Check if it is still running.', wait: 'Loading…' },
          zh: { title: '专注对话', aside: '搁置', busy: '运行中', empty: '发送消息即可添加对话。',
            only: '仅显示专注对话', browse: '浏览对话', pending: '等待回复', unread: '未读', archived: '已归档',
            full: '先搁置一个对话，再开始新对话。', allBusy: '请等待一个对话结束，然后将其搁置。',
            unavailable: '无法加载对话，请重试。',
            failed: '无法搁置此对话，请检查它是否仍在运行。', wait: '加载中…' },
        })
        const t = ctx.locale.bind(name)

        function ShowChats({ chats, browse, useSessions, useSessionStatus, useContextMenu, useWorkspaces }) {
          const byId = useSessions(s => s.byId)
          const statuses = useSessionStatus(s => s)
          const archived = useWorkspaces(s => s.archivedSessionIds)
          const { getTriggerProps } = useContextMenu()
          return h('nav', { className: 'dsf-list', 'aria-label': t('title') },
            h('header', null, t('title'), h('button', { type: 'button', onClick: browse }, t('browse'))),
            !chats ? h('p', null, t('wait')) : !chats.length ? h('p', null, t('empty')) :
              chats.map((chat, i) => {
                const session = byId[chat.id]
                const disabled = archived.includes(chat.id)
                const label = (disabled ? `${t('archived')}: ` : '') + getTitle(session, chat, i)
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
          const menu = useRef(null)
          const trigger = useRef(null)
          const menuId = useId()
          const [chats, setChats] = useState(null)
          const [notice, setNotice] = useState('')
          const [saving, setSaving] = useState(false)
          const [expanded, setExpanded] = useState(false)
          const [onlyFocused, setOnlyFocused] = useState(readPreference)
          const sequence = useRef(0)
          const running = useSessions(s => s.ids.filter(id => s.byId[id]?.running).join(','))
          const byId = useSessions(s => s.byId)
          const archived = useWorkspaces(s => s.archivedSessionIds)
          const count = chats?.length
          const atLimit = count === 3
          const title = count == null ? t(notice || 'wait') : `${t('title')} · ${count}/3`

          function changeFilter(enabled) {
            setOnlyFocused(enabled)
            try { localStorage.setItem(preference, String(enabled)) } catch { /* Keep the tab preference without browser storage. */ }
          }

          // Leave DSH's workspace browser registered underneath. Restore it on collapse, failure or opt-out.
          const filtered = wide && onlyFocused && notice !== 'unavailable'
          const members = JSON.stringify(chats?.map(({ id, since }) => ({ id, since })) ?? null)
          useEffect(() => {
            if (!filtered) return
            const items = JSON.parse(members)
            const slot = 'sidebar.workspaces'
            return ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, priority: -1 },
              props => h(ShowChats, { ...props, chats: items, browse: () => changeFilter(false) })))
          }, [filtered, members])

          const refresh = useCallback(async () => {
            const current = ++sequence.current
            try {
              const response = await fetch('/api/dsh-focus', { cache: 'no-store' })
              if (!response.ok) throw new Error()
              const next = await response.json()
              if (sequence.current === current) {
                setChats(next)
                setNotice(previous => previous === 'unavailable' ? '' : previous)
              }
            } catch {
              if (sequence.current === current) setNotice('unavailable')
            }
          }, [])

          useEffect(() => { refresh() }, [running, refresh])
          useEffect(() => {
            const panel = menu.current
            const button = trigger.current
            button.popoverTargetElement = panel
            function syncMenu() {
              const open = panel.matches(':popover-open')
              setExpanded(open)
              if (!open) return
              setNotice('')
              refresh()
              panel.focus()
            }
            panel.addEventListener('toggle', syncMenu)
            window.addEventListener('focus', refresh)
            return () => {
              button.popoverTargetElement = null
              panel.removeEventListener('toggle', syncMenu)
              window.removeEventListener('focus', refresh)
              sequence.current++
            }
          }, [refresh, wide])

          async function setAside({ id, since }) {
            setSaving(true)
            setNotice('')
            try {
              const response = await fetch('/api/dsh-focus', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, since }),
              })
              if (!response.ok) throw new Error()
              menu.current?.hidePopover()
              trigger.current?.focus()
            } catch {
              setNotice('failed')
            } finally {
              setSaving(false)
              refresh()
            }
          }

          function positionMenu() {
            const panel = menu.current
            const rect = trigger.current.getBoundingClientRect()
            panel.style.left = `${Math.max(8, rect.right - 312)}px`
            panel.style.top = `${Math.max(8, Math.min(rect.bottom + 5, innerHeight - 265))}px`
          }

          const tooltip = onlyFocused ? title : `${title} · ${t('only')}`
          const dots = h('button', { type: 'button', className: 'dsf-dots', ref: trigger, title: tooltip,
            'data-full': atLimit, 'aria-label': tooltip, 'aria-haspopup': 'dialog', 'aria-controls': menuId,
            'aria-expanded': expanded, onClick: positionMenu,
          }, [0, 1, 2].map(i => h('span', { key: i, 'aria-hidden': true, 'data-filled': i < count })))

          return h(Fragment, null,
            h('style', null, css),
            wide ? h('div', { className: 'dsf-row' }, children, dots) : h(Fragment, null, children, dots),
            h('div', { className: 'dsf-menu', ref: menu, id: menuId, popover: 'auto', role: 'dialog', 'aria-label': t('title'),
              tabIndex: -1, onKeyDown(event) {
                if (event.key !== 'Escape') return
                event.stopPropagation()
                event.preventDefault()
                menu.current.hidePopover()
                trigger.current.focus()
              } },
              h('header', null, title),
              notice ? h('p', { role: 'status' }, t(notice)) :
                atLimit ? h('p', null, t(chats.every(chat => chat.busy) ? 'allBusy' : 'full')) : count === 0 && h('p', null, t('empty')),
              chats?.map((chat, i) => {
                const disabled = archived.includes(chat.id)
                const label = (disabled ? `${t('archived')}: ` : '') + getTitle(byId[chat.id], chat, i)
                const action = t(chat.busy ? 'busy' : 'aside')
                return h('section', { key: chat.id },
                  h('button', { type: 'button', className: 'dsf-title', title: label, disabled, onClick() {
                    menu.current.hidePopover()
                    ctx.uiWorkspace.openSession(chat.id)
                  } }, label),
                  h('button', { type: 'button', className: 'dsf-aside', disabled: saving || chat.busy,
                    'aria-label': `${action}: ${label}`, onClick: () => setAside(chat) }, action))
              }),
              h('label', { className: 'dsf-filter' },
                h('input', { type: 'checkbox', checked: onlyFocused, onChange: event => changeFilter(event.target.checked) }), t('only'))))
        }

        const slot = 'sidebar.session.action'
        ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: name }, ShowFocus))
      },
    }
  },
})
