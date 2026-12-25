const plugin = require("@opencode/plugin")
const ui = require("@opencode/ui")
module.exports = plugin.defineWindow((ctx) => {
  require("./editor")(ctx)
  const ws = ctx.GetService("Workspace")
  const system = ctx.GetService("System")
  const toast = ctx.GetService("Toast")
  const trees = {}
  const panel = ctx.AddPanel({
    id: "explorer",
    title: "Explorer",
    icon: "filetree",
    pane: "side",
    onClose(p) {
      const state = trees[p.sessionId]
      if (state) state.tree.Close()
      delete trees[p.sessionId]
    },
    render(view, p) {
      const root = p.directory
      let state = trees[p.sessionId]
      if (!state || state.root !== root) {
        if (state) state.tree.Close()
        state = { root, tree: ws.OpenTree(root), selected: "", time: 0 }
        trees[p.sessionId] = state
      }
      return ui.fileTree({
        tree: state.tree,
        selectedPath: state.selected,
        onSelect(e) {
          const now = system.Now()
          if (state.selected === e.path && now - state.time < 400) ws.OpenFile(p.sessionId, e.path)
          state.selected = e.path
          state.time = now
          panel.Refresh()
        },
        async onContextMenu(e) {
          try {
            const path = e.path
            if (!path) return
            const prefix = root.endsWith("/") ? root : root + "/"
            const relative = path.startsWith(prefix) ? path.slice(prefix.length) : path
            const full = path.startsWith("/") ? path : prefix + path
            const items = [
              { id: "abs", title: "Copy Path" },
              { id: "rel", title: "Copy Relative Path" },
            ]
            const remote = !ctx.GetService("Server").IsLocal()
            if (remote) items.push({ id: "save", title: "Download to This Computer…" })
            items.push({ id: "open", title: "Open File" }, { id: "refresh", title: "Refresh" })
            const action = await ctx.GetService("Menu").OpenAsync({ x: e.x, y: e.y, items })
            if (action === "abs" || action === "rel") {
              const value = action === "abs" ? full : relative
              system.CopyText(value)
              toast.Success("Path copied", value)
            }
            if (action === "open") ws.OpenFile(p.sessionId, relative)
            if (action === "refresh") state.tree.Refresh()
            if (action === "save") {
              const server = ctx
                .GetService("Servers")
                .List()
                .find((s) => s.current)
              const host = server.name
              const progress = toast.Show({
                title: "Downloading from " + host,
                description: relative,
                persistent: true,
              })
              try {
                const result = await ctx.GetService("Process").RunAsync({
                  program: require("./paths").download,
                  args: [host, full],
                  timeout: 86400,
                })
                if (!result.ok) toast.Error("Download failed", result.stderr || result.error)
                else if (result.stdout.trim())
                  toast.Show({
                    title: "Downloaded",
                    description: result.stdout.trim(),
                    actions: [{ label: "Show in Finder", revealPath: result.stdout.trim() }],
                  })
              } finally {
                progress.Dismiss()
              }
            }
          } catch (err) {
            toast.Error("Explorer", String(err))
          }
        },
      })
    },
  })
})
