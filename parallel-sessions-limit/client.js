window.__ModuleLoader__.load({
  id: 'dsh-focus',
  factory(require) {
    const { createElement: h, Fragment, useState, useRef, useEffect, useCallback, useId } = require('react')
    const name = 'dsh-focus-parallel-sessions-limit'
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
    `

    return {
      inject: ['slots', 'locale', 'uiWorkspace'],
      apply(ctx) {
        ctx.locale.register(name, {
          en: { title: 'Chats in focus', aside: 'Set aside', busy: 'Running', empty: 'Send a message to add a chat.',
            full: 'Set one aside before starting another.', allBusy: 'Wait for a chat to finish, then set it aside.',
            unavailable: 'Could not load chats. Try again.',
            failed: 'Could not set this chat aside. Check if it is still running.', wait: 'Loading…' },
          zh: { title: '专注对话', aside: '搁置', busy: '运行中', empty: '发送消息即可添加对话。',
            full: '先搁置一个对话，再开始新对话。', allBusy: '请等待一个对话结束，然后将其搁置。',
            unavailable: '无法加载对话，请重试。',
            failed: '无法搁置此对话，请检查它是否仍在运行。', wait: '加载中…' },
        })
        const t = ctx.locale.bind(name)

        function ShowFocus({ wide, children, useSessions }) {
          const menu = useRef(null)
          const trigger = useRef(null)
          const menuId = useId()
          const [chats, setChats] = useState(null)
          const [notice, setNotice] = useState('')
          const [saving, setSaving] = useState(false)
          const [expanded, setExpanded] = useState(false)
          const sequence = useRef(0)
          const running = useSessions(s => s.ids.filter(id => s.byId[id]?.running).join(','))
          const byId = useSessions(s => s.byId)
          const count = chats?.length
          const atLimit = count === 3
          const title = count == null ? t(notice || 'wait') : `${t('title')} · ${count}/3`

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
            panel.style.top = `${Math.max(8, Math.min(rect.bottom + 5, innerHeight - 220))}px`
          }

          const dots = h('button', { type: 'button', className: 'dsf-dots', ref: trigger, title,
            'data-full': atLimit, 'aria-label': title, 'aria-haspopup': 'dialog', 'aria-controls': menuId,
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
                const label = byId[chat.id]?.title || `${byId[chat.id]?.displayTitle || new Date(chat.since).toLocaleString()} · ${i + 1}`
                const action = t(chat.busy ? 'busy' : 'aside')
                return h('section', { key: chat.id },
                  h('button', { type: 'button', className: 'dsf-title', title: label, onClick() {
                    menu.current.hidePopover()
                    ctx.uiWorkspace.openSession(chat.id)
                  } }, label),
                  h('button', { type: 'button', className: 'dsf-aside', disabled: saving || chat.busy,
                    'aria-label': `${action}: ${label}`, onClick: () => setAside(chat) }, action))
              })))
        }

        const slot = 'sidebar.session.action'
        ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: name }, ShowFocus))
      },
    }
  },
})
