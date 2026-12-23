window.__ModuleLoader__.load({
  id: 'dsh-focus',
  factory(require) {
    const { createElement: h, Fragment, useState, useRef, useEffect, useCallback, useId, useSyncExternalStore } = require('react')
    // DSH serves one client bundle per package. Each registrar below is independent.
    const name = 'dsh-focus-parallel-sessions-limit'
    const preference = 'dsh-focus.onlyFocused'

    function readPreference() {
      try { return localStorage.getItem(preference) !== 'false' } catch { return true }
    }

    function createStore(value = null) {
      let current = value
      const listeners = new Set()
      return {
        getSnapshot: () => current,
        subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
        update(next) {
          if (JSON.stringify(current) === JSON.stringify(next)) return
          current = next
          for (const listener of listeners) listener()
        },
      }
    }

    function post(url, body, signal) {
      return fetch(url, { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    }

    function configValue(config, key, fallback) {
      const ref = config?.[key]
      return ref?.getSnapshot?.() ?? ref?.get?.() ?? fallback
    }

    function useConfigValue(config, key, fallback) {
      const ref = config?.[key]
      return useSyncExternalStore(
        listener => ref?.subscribe ? ref.subscribe(listener) : () => {},
        () => configValue(config, key, fallback),
      )
    }

    function readSuggestionSettings(config) {
      return {
        capture: configValue(config, 'suggestCapture', true),
        newSession: configValue(config, 'suggestNewSession', true),
        split: configValue(config, 'suggestSplit', true),
        needed: configValue(config, 'suggestNeededHere', true),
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
      .dsf-row { display:flex; flex:1; min-width:0; align-items:center; border-radius:10px; background:var(--dsw-alias-bg-layer-1); }
      .dsf-row [data-slot-children="sidebar.session.action"] { flex:1; min-width:0; }
      .dsf-dots, .dsf-switch { display:flex; align-items:center; justify-content:center; gap:3px; cursor:pointer; width:32px; height:32px; border:0; border-radius:7px; padding:0; background:transparent; color:var(--dsw-alias-label-secondary); }
      .dsf-row .dsf-dots { margin-inline-end:4px; width:auto; min-width:32px; padding:0 5px; }
      .dsf-dots span { box-sizing:border-box; width:5px; height:5px; border-radius:50%; border:1px solid currentColor; }
      .dsf-dots span[data-filled=true] { background:currentColor; }
      .dsf-dots:hover, .dsf-dots[aria-expanded=true], .dsf-switch:hover { color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-layer-2); }
      .dsf-list { min-width:0; color:var(--dsw-alias-label-primary); font-size:14px; }
      .dsf-list header { display:flex; align-items:center; justify-content:space-between; min-height:36px; padding-inline-start:var(--dsh-sidebar-row-padding); font-size:13px; font-weight:500; color:var(--dsw-alias-label-secondary); }
      .dsf-chat { display:flex; align-items:center; gap:9px; width:100%; min-height:36px; text-align:start; background:transparent; color:inherit; font:inherit; cursor:pointer; border:0; padding:7px var(--dsh-sidebar-row-padding); border-radius:8px; }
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
      .dsf-task { margin-block:0 8px; padding:10px 12px 12px; border-radius:var(--dsw-radius-panel); background:var(--dsw-alias-bg-layer-1); border:1px solid var(--dsw-alias-border-l2); color:var(--dsw-alias-label-primary); font-size:14px; }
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
      .dsf-choices button { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:4px 7px; border:1px solid var(--dsw-alias-border-l2); border-radius:var(--dsw-radius-md); min-height:48px; padding:6px; font-weight:500; overflow-wrap:anywhere; background:var(--dsw-alias-bg-layer-2); }
      .dsf-choices button:enabled:hover { border-color:var(--dsw-alias-label-secondary); }
      .dsf-choices small { color:var(--dsw-alias-label-secondary); font-size:12px; }
    `
    const settingsCss = `
      .dsf-settings { font-size:13px; }
      .dsf-settings-section { margin-bottom:14px; }
      .dsf-settings h4 { margin:0 0 6px; font-size:13px; font-weight:500; }
      .dsf-setting { display:flex; align-items:flex-start; gap:8px; margin:8px 0; }
      .dsf-setting span { display:block; }
      .dsf-setting small, .dsf-hint { display:block; margin-top:2px; color:var(--dsw-alias-label-secondary); font-size:12px; }
      .dsf-setting input[type=number] { width:84px; padding:4px 6px; border:1px solid var(--dsw-alias-border-l2); border-radius:var(--dsw-radius-sm); background:transparent; color:inherit; font:inherit; }
      .dsf-setting input[type=checkbox] { margin-top:2px; }
      .dsf-settings button { margin-top:8px; padding:6px 12px; border:0; border-radius:var(--dsw-radius-md); background:var(--dsw-alias-button-primary-fill); color:var(--dsw-alias-label-primary-foreground); cursor:pointer; }
      .dsf-settings button:disabled { opacity:.5; cursor:default; }
    `

    function registerLimit(ctx, t, config) {
      const menus = ctx.contextMenus
      const count = createStore()
      async function fetchChats() {
        const response = await fetch('/api/dsh-focus', { cache: 'no-store' })
        if (!response.ok) throw new Error(t('unavailable'))
        const chats = await response.json()
        count.update(chats.length)
        return chats
      }
      function getTitle(session, chat, index, archived) {
        const title = session?.title || `${session?.displayTitle || new Date(chat.since).toLocaleString()} · ${index + 1}`
        return archived ? `${t('archived')}: ${title}` : title
      }
      for (const key of Object.keys(icons)) {
        ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({ name: 'contextMenu.icon', key: `${name}.${key}` }, () => renderIcon(key)))
      }

      function ShowChats({ list, browse, useSessions, useSessionStatus, useContextMenu }) {
        const chats = useSyncExternalStore(list.subscribe, list.getSnapshot)
        const byId = useSessions(s => s.byId)
        const statuses = useSessionStatus(s => s)
        const { getTriggerProps } = useContextMenu()
        return h('nav', { className: 'dsf-list', 'aria-label': t('title') },
          h('header', null, t('title'), h('button', { type: 'button', className: 'dsf-switch', onClick: browse, title: t('all'), 'aria-label': t('all') }, renderIcon('all'))),
          !chats ? h('p', null, t('wait')) : !chats.length ? h('p', null, t('empty')) : chats.map(chat => {
            const session = byId[chat.id]
            const { label, archived: disabled } = chat
            const state = statuses.get(chat.id)
            const status = state?.pendingInteraction ? 'pending' : state?.running ? 'busy' : state?.completionUnread ? 'unread' : null
            const caption = status ? `${label}, ${t(status)}` : label
            return h('button', {
              ...getTriggerProps({ kind: 'session', value: { sessionId: chat.id, displayTitle: label } }),
              key: chat.id, type: 'button', className: 'dsf-chat', title: caption, disabled, 'data-status': status,
              'aria-current': session?.retainedBy.mainView > 0, 'aria-label': caption, onClick: () => ctx.uiWorkspace.openSession(chat.id),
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
        const used = chats?.length
        const maxSessions = useConfigValue(config, 'maxSessions', 3)
        const limitEnabled = useConfigValue(config, 'limitEnabled', true)
        const title = unavailable ? t('unavailable') : used == null ? t('wait') : `${t('title')} · ${used}/${maxSessions}`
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
        const filtered = limitEnabled && wide && onlyFocused && !unavailable
        useEffect(() => {
          if (!filtered) return
          function browse() { trigger.current?.focus(); changeFilter(false) }
          const slot = 'sidebar.workspaces'
          return ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, priority: -1 },
            props => h(ShowChats, { ...props, list, browse })))
        }, [filtered, list, changeFilter])
        const refresh = useCallback(async () => {
          const current = ++sequence.current
          try {
            const next = await fetchChats()
            if (sequence.current === current) { setChats(next); setUnavailable(false) }
          } catch { if (sequence.current === current) setUnavailable(true) }
        }, [])
        useEffect(() => { refresh() }, [archived, running, refresh])
        useEffect(() => {
          window.addEventListener('focus', refresh)
          return () => { window.removeEventListener('focus', refresh); sequence.current++ }
        }, [refresh])
        const setAside = useCallback(async ({ id, since }) => {
          try {
            const response = await post('/api/dsh-focus', { id, since })
            if (!response.ok) throw new Error(t('failed'))
          } finally { refresh() }
        }, [refresh])
        const kind = name + opener
        useEffect(() => menus.register({
          id: name, target: kind, order: 0, observe: () => [list],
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
              children: items.map(chat => ({
                id: chat.id, label: chat.busy ? `${t('busy')}: ${chat.label}` : chat.label,
                disabled: chat.busy, failureLabel: t('failed'), run: () => setAside(chat),
              })),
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
        const dots = limitEnabled && h('button', { type: 'button', className: 'dsf-dots', ref: trigger, title,
          'aria-label': title, 'aria-haspopup': 'menu', 'aria-expanded': expanded,
          onPointerDown: event => event.stopPropagation(), onClick: openMenu,
        }, Array.from({ length: maxSessions }, (_, i) => h('span', { key: i, 'aria-hidden': true, 'data-filled': i < used })))
        return h(Fragment, null, h('style', null, css),
          wide && limitEnabled ? h('div', { className: 'dsf-row' }, children, dots)
            : h(Fragment, null, children, dots))
      }

      const slot = 'sidebar.session.action'
      ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: name }, ShowFocus))
      return { count, fetchChats }
    }

    function registerCheck(ctx, t, holds) {
      const service = ctx.conversation[Symbol.for('cordis.original')] ?? ctx.conversation
      const send = service.sendSession
      async function intercept(session, text, attachments, mode, signal, accept) {
        const submit = () => send.call(this, session, text, attachments, mode, signal, accept)
        const { sessionId, blank, subagent } = session.getSnapshot()
        if (blank || subagent || !text.trim()) return submit()
        const shell = service.input.for(ctx.sessions.scope(sessionId))
        const { draft, draftRev, occurrences } = shell.state.getSnapshot()
        if (!draft.trim()) return submit()
        const held = holds.get(shell)
        if (held?.revision === draftRev) {
          if (!held.once || held.busy) return { kind: 'error' }
          holds.delete(shell)
          return submit()
        }
        holds.delete(shell)
        let result
        try {
          const response = await post('/api/dsh-focus/check', { id: sessionId, text: draft },
            AbortSignal.any([signal, AbortSignal.timeout(3500)]))
          if (response.status === 200) result = await response.json()
          else if (response.status !== 204 && response.status !== 404) throw new Error()
        } catch { if (!signal.aborted) shell.notify('info', t('unchecked')) }
        if (signal.aborted || shell.state.getSnapshot().draftRev !== draftRev) return { kind: 'error' }
        if (!result) return submit()
        const task = { shell, revision: draftRev, mode, draft, split: draft === text && !occurrences.length ? result.split : null, once: false, busy: null }
        task.isCurrent = () => {
          const state = shell.state.getSnapshot()
          return holds.get(shell) === task && state.draftRev === draftRev && state.phase === 'plain'
        }
        task.sendOnce = () => {
          if (!task.isCurrent() || task.busy) return
          task.once = true
          shell.submit(mode)
        }
        holds.set(shell, task)
        return { kind: 'error' }
      }
      if (typeof send !== 'function') return
      ctx.effect(() => {
        const previous = Object.getOwnPropertyDescriptor(service, 'sendSession')
        Object.defineProperty(service, 'sendSession', { configurable: true, writable: true, value: intercept })
        return () => {
          if (service.sendSession !== intercept) return
          if (previous) Object.defineProperty(service, 'sendSession', previous)
          else delete service.sendSession
        }
      })
    }

    // Generic card for a held draft. Each suggestion type registers itself with add().
    function registerSuggestions(ctx, t, holds, settings) {
      const service = ctx.conversation[Symbol.for('cordis.original')] ?? ctx.conversation
      const items = []
      function add(item) {
        ctx.effect(() => {
          items.push(item)
          items.sort((a, b) => a.order - b.order)
          return () => items.splice(items.indexOf(item), 1)
        })
      }

      // A `move` suggestion takes the draft (or its split part) out of this chat once it succeeds.
      async function act(task, id, view = {}) {
        const item = items.find(i => i.id === id)
        if (!item || !task.isCurrent() || task.busy || item.hidden?.(view) === true) return
        if (!item.move) return item.run(task, view)
        task.busy = id
        const part = view.part && task.split
        const text = part ? task.draft.slice(part.start, part.end).trim() : task.draft
        try {
          await item.move(text, view)
          if (task.isCurrent()) {
            holds.delete(task.shell)
            task.shell.setDraft(part ? (task.draft.slice(0, part.start) + task.draft.slice(part.end)).trim() : '')
          }
          task.shell.notify('info', t(item.done))
        } catch { task.shell.notify('error', t(item.failed)) }
        finally { task.busy = null }
      }

      function Card({ task, input, id, useWorkspaces }) {
        const workspace = useWorkspaces(s => s.items.find(w => w.sessionIds.includes(id))?.workspaceId)
        const [busy, setBusy] = useState(null)
        const [part, setPart] = useState(false)
        const flags = useSyncExternalStore(settings.subscribe, settings.getSnapshot)
        const view = { task, input, workspace, busy, part: part && Boolean(task.split), setPart, flags }
        const states = items.map(item => item.use?.())
        async function run(item) {
          if (item.move) setBusy(item.id)
          await act(task, item.id, view)
          if (item.move) setBusy(null)
        }
        const buttons = slot => items.map((item, i) => item.slot !== slot || item.hidden?.(view, states[i]) ? null
          : h('button', { key: item.id, type: 'button', disabled: !!busy || item.disabled?.(view, states[i]),
            title: item.title?.(view, states[i]), 'aria-label': item.ariaLabel, onClick: () => run(item) },
          item.icon?.(), busy === item.id ? t('wait') : item.label(view, states[i])))
        return h('section', { className: 'dsf-task', 'aria-label': t('separate'), 'aria-busy': Boolean(busy) },
          h('style', null, taskCss),
          h('header', null, h('span', { role: 'status' }, t(view.part ? 'move' : 'separate')), ...buttons('header')),
          view.part && h('p', null, input.draft.slice(task.split.start, task.split.end).trim()),
          h('div', { className: 'dsf-choices' }, ...buttons('main')),
          h('footer', null, ...buttons('footer'), input.attachmentIds.length > 0 && t('textOnly')))
      }

      const dock = 'conversation.input.dock'
      ctx.slots.inject(dock, () => ctx.slots.register({
        name: dock, id: name, order: 30,
        inject: id => {
          const getTask = () => {
            const scope = ctx.sessions.scope(id)
            return scope && holds.get(service.input.for(scope))
          }
          return { getTask, act: (itemId, view) => { const task = getTask(); return task && act(task, itemId, view) } }
        },
      }, ({ session, input, useWorkspaces, getTask }) => {
        if (input.phase !== 'plain') return null
        const task = getTask()
        if (!task || task.revision !== input.draftRev) return null
        return h(Card, { key: `${session.sessionId}:${input.draftRev}`, task, input, id: session.sessionId, useWorkspaces })
      }))
      return { add }
    }

    function registerNeededHere(suggestions, t) {
      suggestions.add({ id: 'needed', order: 0, slot: 'header', hidden: view => view.flags?.needed === false,
        label: () => t('needed'), title: () => t('sendOnce'), run: task => task.sendOnce() })
    }

    function registerSplit(suggestions, t) {
      suggestions.add({ id: 'split', order: 0, slot: 'footer', hidden: view => view.flags?.split === false || !view.task.split,
        label: view => t(view.part ? 'whole' : 'split'), run: (task, view) => view.setPart?.(!view.part) })
    }

    function registerCapture(suggestions, t) {
      suggestions.add({
        id: 'capture', order: 10, slot: 'main', hidden: view => view.flags?.capture === false,
        ariaLabel: `Todoist: ${t('capture')}`, done: 'captured', failed: 'captureError',
        icon: () => h('svg', { width: 19, height: 19, viewBox: '0 0 24 24', 'aria-hidden': true },
          h('rect', { width: 24, height: 24, rx: 5, fill: '#e44332' }),
          h('path', { d: 'M1 6l6 3.4L19 3M1 11l6 3.4L19 8M1 16l6 3.4L19 13', stroke: 'white', strokeWidth: 1.8, fill: 'none' })),
        label: () => t('capture'),
        async move(text) {
          if (!(await post('/api/dsh-focus/capture', { text }, AbortSignal.timeout(20000))).ok) throw new Error()
        },
      })
    }

    function registerNewSession(ctx, suggestions, t, { count, fetchChats }, config) {
      suggestions.add({
        id: 'start', order: 20, slot: 'main', hidden: view => view.flags?.newSession === false,
        done: 'started', failed: 'startError',
        use() {
          useEffect(() => { void fetchChats().catch(() => count.update(null)) }, [])
          const used = useSyncExternalStore(count.subscribe, count.getSnapshot)
          const max = useConfigValue(config, 'maxSessions', 3)
          return { used, max }
        },
        label: (view, state) => [t('start'), h('small', { key: 'used' }, state.used == null ? '…' : `${state.used}/${state.max}`)],
        disabled: (view, state) => state.used == null || state.used >= state.max,
        title: (view, state) => state.used == null ? t('unavailable') : state.used >= state.max ? t('full') : undefined,
        async move(text, view) {
          if ((await fetchChats()).length >= configValue(config, 'maxSessions', 3)) throw new Error()
          const id = await ctx.sessions.create({ workspaceId: view.workspace })
          const ref = ctx.sessions.retain(id, { source: 'controllerOperation' })
          try {
            const { session } = await ref.ready
            if (!(await session.prompt([{ type: 'text', text }], 'queue')).ok) throw new Error()
          } finally { ref.release() }
        },
      })
    }

    const settingsLocale = 'dsh-focus-settings'
    const limitSettingsGroups = [
      { title: 'limitSection', fields: [
        { key: 'limitEnabled', kind: 'checkbox', label: 'limitEnabled', hint: 'limitEnabledHint' },
        { key: 'maxSessions', kind: 'number', label: 'maxSessions', hint: 'maxSessionsHint', min: 1, max: 10, step: 1 },
      ] },
      { title: 'suggestionsSection', fields: [
        { key: 'suggestCapture', kind: 'checkbox', label: 'suggestCapture' },
        { key: 'suggestNewSession', kind: 'checkbox', label: 'suggestNewSession' },
        { key: 'suggestSplit', kind: 'checkbox', label: 'suggestSplit' },
        { key: 'suggestNeededHere', kind: 'checkbox', label: 'suggestNeededHere' },
      ] },
    ]
    const checkSettingsGroups = [
      { title: 'checkSection', fields: [
        { key: 'separateThreshold', kind: 'number', label: 'separateThreshold', hint: 'thresholdHint', min: 0, max: 1, step: 0.01 },
        { key: 'splitThreshold', kind: 'number', label: 'splitThreshold', hint: 'thresholdHint', min: 0, max: 1, step: 0.01 },
        { key: 'keepThreshold', kind: 'number', label: 'keepThreshold', hint: 'thresholdHint', min: 0, max: 1, step: 0.01 },
        { key: 'maxLength', kind: 'number', label: 'maxLength', hint: 'maxLengthHint', min: 1, max: 100000, step: 1 },
      ] },
    ]

    function createSettingsPage(ts, groups, summaryKey, noteKey) {
      return function SettingsPage({ view, form }) {
        const [draft, setDraft] = useState({})
        const [status, setStatus] = useState(null)
        if (view === 'summary') return ts(summaryKey)
        const state = form?.state
        if (state?.status !== 'ready') return h('p', { role: 'status' }, ts(state?.status === 'loading' ? 'loading' : 'unavailable'))
        const values = { ...state.value, ...draft }
        const readonly = !state.writable || status === 'saving'
        const fields = groups.flatMap(group => group.fields)
        const changed = Object.keys(draft).filter(key => values[key] !== state.value?.[key])
        const invalid = changed.some(key => {
          const field = fields.find(f => f.key === key)
          const value = Number(values[key])
          return field?.kind === 'number' && (!Number.isFinite(value) || value < field.min || value > field.max)
        })
        function change(key, value) { setStatus(null); setDraft(prev => ({ ...prev, [key]: value })) }
        async function save() {
          if (readonly || invalid || !changed.length) return
          setStatus('saving')
          const ops = changed.map(key => {
            const field = fields.find(f => f.key === key)
            return { op: 'set', path: [key], value: field?.kind === 'number' ? Number(values[key]) : values[key] }
          })
          const saved = await form.mutate(ops, state.revision).catch(() => false)
          if (saved) setDraft({})
          setStatus(saved ? 'saved' : 'error')
        }
        return h('div', { className: 'dsf-settings' },
          h('style', null, settingsCss),
          ...groups.map(group => h('section', { key: group.title, className: 'dsf-settings-section' },
            h('h4', null, ts(group.title)),
            ...group.fields.map(field => h('label', { key: field.key, className: 'dsf-setting' },
              field.kind === 'checkbox'
                ? h('input', { type: 'checkbox', checked: Boolean(values[field.key]), disabled: readonly, onChange: e => change(field.key, e.target.checked) })
                : h('input', { type: 'number', value: values[field.key] ?? '', min: field.min, max: field.max, step: field.step, disabled: readonly, onChange: e => change(field.key, e.target.value) }),
              h('span', null, ts(field.label), field.hint && h('small', null, ts(field.hint))))))),
          noteKey && h('p', { className: 'dsf-hint' }, ts(noteKey)),
          h('button', { type: 'button', disabled: readonly || invalid || !changed.length, onClick: save }, ts(status === 'saving' ? 'saving' : 'save')),
          status && status !== 'saving' && h('p', { role: status === 'error' ? 'alert' : 'status', className: 'dsf-hint' }, ts(status === 'saved' ? 'saved' : 'saveFailed')))
      }
    }

    function registerSettings(ctx, ts) {
      ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
        name: 'plugins.row.config', key: 'dsh-focus#dsh-focus-parallel-sessions-limit', locale: settingsLocale,
      }, createSettingsPage(ts, limitSettingsGroups, 'limitSummary')))
      ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
        name: 'plugins.row.config', key: 'dsh-focus#dsh-focus-jev-check', locale: settingsLocale,
      }, createSettingsPage(ts, checkSettingsGroups, 'checkSummary', 'featureNote')))
    }

    return {
      inject: ['slots', 'locale', 'uiWorkspace', 'contextMenus', 'conversation', 'sessions'],
      apply(ctx, config) {
        ctx.locale.register(name, {
          en: { title: 'In focus', aside: 'Set aside', busy: 'Running', empty: 'Send a message to add a chat.', only: 'Show focused chats', all: 'Show all chats', open: 'Open focused chat', pending: 'Waiting for you', unread: 'Unread', archived: 'Archived', separate: 'Separate task?', needed: 'Needed here', split: 'Suggest split', whole: 'Use whole draft', sendOnce: 'Send this once without changing the task.', move: 'Move only this part?', capture: 'Capture', start: 'New session', captured: 'Saved to Todoist Inbox.', started: 'Started in a new session.', full: 'All focused sessions are in use. Set one aside to start another.', textOnly: 'Text only. Files stay here.', unchecked: 'Focus check unavailable. Sending without it.', captureError: 'Could not confirm capture. Check Todoist before retrying.', startError: 'Could not confirm the new session. Check the sidebar.', unavailable: 'Could not load chats. Try again.', failed: 'Could not set this chat aside. Check if it is still running.', wait: 'Loading…' },
          zh: { title: '专注对话', aside: '搁置', busy: '运行中', empty: '发送消息即可添加对话。', only: '仅显示专注对话', all: '显示所有对话', open: '打开专注对话', pending: '等待回复', unread: '未读', archived: '已归档', separate: '这是另一项任务吗？', needed: '本任务需要', split: '建议拆分', whole: '使用整条消息', sendOnce: '仅发送这一次，不改变原任务。', move: '仅移出这部分？', capture: '收集', start: '新建对话', captured: '已保存到 Todoist 收件箱。', started: '已在新对话中启动。', full: '专注对话名额已用完。请先搁置一个对话。', textOnly: '仅移出文字，文件留在此处。', unchecked: '暂时无法检查任务范围，直接发送。', captureError: '无法确认保存结果。重试前请检查 Todoist。', startError: '无法确认是否已启动，请查看侧栏。', unavailable: '无法加载对话，请重试。', failed: '无法搁置此对话，请检查它是否仍在运行。', wait: '加载中…' },
        })
        const t = ctx.locale.bind(name)
        ctx.locale.register(settingsLocale, {
          en: { limitSummary: 'Sessions and suggestions', checkSummary: 'Jev check thresholds', limitSection: 'Parallel sessions', limitEnabled: 'Limit parallel sessions', limitEnabledHint: 'When off, focus never refuses a send.', maxSessions: 'Maximum focused chats', maxSessionsHint: 'From 1 to 10. Empty chats do not use a slot.', suggestionsSection: 'Suggestions', suggestCapture: 'Todoist capture', suggestNewSession: 'New session', suggestSplit: 'Suggest split', suggestNeededHere: 'Needed here', checkSection: 'Task check', separateThreshold: 'Separate task threshold', splitThreshold: 'Separate sentence threshold', keepThreshold: 'Keep sentence threshold', thresholdHint: 'From 0 to 1. Higher is stricter.', maxLength: 'Maximum text length', maxLengthHint: 'Longer drafts skip the check.', featureNote: 'Also enable One task per chat in Jev settings.', save: 'Save', saving: 'Saving…', saved: 'Saved.', saveFailed: 'Could not save. Check the value and try again.', loading: 'Loading…', unavailable: 'Settings are unavailable.' },
          zh: { limitSummary: '会话与建议', checkSummary: 'Jev 检查阈值', limitSection: '并行会话', limitEnabled: '限制并行会话', limitEnabledHint: '关闭后，专注不会拒绝发送。', maxSessions: '最多专注对话数', maxSessionsHint: '范围 1 到 10。空对话不占名额。', suggestionsSection: '建议', suggestCapture: '收集到 Todoist', suggestNewSession: '新建对话', suggestSplit: '建议拆分', suggestNeededHere: '本任务需要', checkSection: '任务检查', separateThreshold: '独立任务阈值', splitThreshold: '独立句子阈值', keepThreshold: '保留句子阈值', thresholdHint: '范围 0 到 1。越高越严格。', maxLength: '最大文本长度', maxLengthHint: '更长的草稿不检查。', featureNote: '还需在 Jev 设置中启用 One task per chat。', save: '保存', saving: '保存中…', saved: '已保存。', saveFailed: '保存失败。请检查数值后重试。', loading: '加载中…', unavailable: '设置不可用。' },
        })
        const ts = ctx.locale.bind(settingsLocale)
        const holds = new WeakMap()
        const limit = registerLimit(ctx, t, config)
        registerCheck(ctx, t, holds)
        const suggestionSettings = createStore(readSuggestionSettings(config))
        ctx.effect(() => {
          const refresh = () => suggestionSettings.update(readSuggestionSettings(config))
          const offs = ['suggestCapture', 'suggestNewSession', 'suggestSplit', 'suggestNeededHere']
            .map(key => config?.[key]?.subscribe?.(refresh)).filter(Boolean)
          return () => offs.forEach(off => off())
        })
        const suggestions = registerSuggestions(ctx, t, holds, suggestionSettings)
        registerNeededHere(suggestions, t)
        registerSplit(suggestions, t)
        registerCapture(suggestions, t)
        registerNewSession(ctx, suggestions, t, limit, config)
        registerSettings(ctx, ts)
      },
    }
  },
})