const ui = require("@opencode/ui")
const formats =
  "txt md markdown mdx html htm css scss c h cpp cc cxx hpp hh cu cuh py pyi js jsx ts tsx mjs cjs rs go java kt swift sh bash zsh json jsonc yaml yml toml ini cfg conf xml csv tsv sql tex bib rst lua rb r vue svelte".split(
    " ",
  )

/** @param {WindowContext} ctx */
module.exports = function (ctx) {
  const servers = ctx.GetService("Servers")
  const toast = ctx.GetService("Toast")
  const changed = ctx.CreateSignal()
  const files = new Map()

  async function io(file, write) {
    const payload = { root: file.root, path: file.path }
    if (write) {
      payload.original = file.original
      payload.text = write.text
    }
    const result = await ctx.GetService("Process").RunAsync({
      program: "/usr/bin/python3",
      args: ["-X", "utf8", require("./paths").fileIO, file.host],
      stdin: JSON.stringify(payload),
      timeout: 30,
    })
    if (!result.ok) throw new Error(result.stderr || result.error || "Cannot access file")
    return JSON.parse(result.stdout)
  }

  async function save(f) {
    if (f.busy || !f.dirty) return
    f.busy = true
    changed.Fire()
    try {
      const value = f.editor.Text()
      const text = f.bom + (f.crlf ? value.split("\n").join("\r\n") : value)
      const result = await io(f, { text })
      if (!result.saved) throw new Error("Save not confirmed")
      f.original = text
      f.base = value
      f.dirty = f.editor.Text() !== value
      toast.Success("Saved · " + f.host, f.path)
    } catch (err) {
      toast.Error("Save failed", String(err))
    } finally {
      f.busy = false
      changed.Fire()
    }
  }

  async function load(f) {
    f.busy = true
    f.error = ""
    changed.Fire()
    try {
      const result = await io(f)
      const raw = result.text
      f.bom = raw.startsWith("\uFEFF") ? "\uFEFF" : ""
      f.crlf = raw.includes("\r\n")
      f.original = raw
      f.base = raw.slice(f.bom.length).split("\r\n").join("\n")
      if (!f.editor) {
        f.editor = ctx.CreateEditor(f.base)
        f.editor.Changed.Connect((value) => {
          const dirty = value !== f.base
          if (dirty !== f.dirty) {
            f.dirty = dirty
            changed.Fire()
          }
        })
        f.editor.KeyPressed.Connect((key) => {
          if (key.toLowerCase() === "mod+s") return save(f)
          if (key === "Tab") f.editor.Insert(f.path.endsWith(".py") ? "    " : "  ")
        })
      } else f.editor.SetText(f.base)
      f.dirty = false
    } catch (err) {
      f.error = String(err)
      toast.Error("Cannot read file", f.error)
    } finally {
      f.busy = false
      changed.Fire()
    }
  }

  async function reload(f) {
    if (f.dirty) {
      const action = await ctx.GetService("Menu").OpenAsync({
        anchorKey: "reload-file",
        items: [
          { id: "keep", title: "Keep editing" },
          { id: "discard", title: "Discard edits and reload", danger: true },
        ],
      })
      if (action !== "discard") return
    }
    await load(f)
  }

  ctx.AddFileViewer({
    id: "source",
    title: "Editor",
    extensions: formats,
    render(view, p) {
      const server = servers.List().find((s) => s.current)
      if (!server) return ui.text("Waiting for connection…")
      const key = server.key + ":" + p.path
      let f = files.get(key)
      if (!f) {
        f = {
          path: p.path,
          root: p.directory,
          host: server.key === "local" ? "local" : server.name,
          busy: true,
          dirty: false,
          preview: false,
        }
        files.set(key, f)
        task.defer(() => load(f))
      }
      const revision = changed.Version()
      return view.Memo("edit:" + key, revision, () => {
        const bar = [
          ui.text(f.host + (f.dirty ? "  • Unsaved" : ""), {
            size: 12,
            color: "text-weak",
            grow: 1,
          }),
        ]
        if (f.editor && /\.(md|markdown|mdx)$/i.test(f.path)) {
          bar.push(
            ui.button({
              text: f.preview ? "Edit" : "Preview",
              variant: "ghost",
              size: "small",
              onPress() {
                f.preview = !f.preview
                changed.Fire()
              },
            }),
          )
        }
        bar.push(
          ui.button({
            key: "reload-file",
            text: "Reload",
            size: "small",
            variant: "ghost",
            disabled: f.busy,
            onPress: () => reload(f),
          }),
        )
        bar.push(
          ui.button({
            text: "Save  ⌘S",
            size: "small",
            variant: "primary",
            disabled: !f.dirty || f.busy,
            onPress: () => save(f),
          }),
        )
        const body = !f.editor
          ? ui.text(f.error || "Opening…", { wrap: true, pad: 12 })
          : f.preview
            ? ui.col({ key: "preview", grow: 1, minH: 0, w: "full", scrollY: true, pad: 16 }, [
                ui.markdown({ source: f.editor.Text(), w: "full" }),
              ])
            : ui.field({
                key: "source:" + key,
                label: "Edit " + f.path,
                editor: f.editor,
                multiline: true,
                mono: true,
                lineNumbers: true,
                variant: "bare",
                grow: 1,
                minH: 0,
                w: "full",
                keys: ["Mod+S", "Tab"],
              })
        return ui.col({ grow: 1, minH: 0, w: "full", h: "full" }, [
          ui.row({ w: "full", gap: 6, px: 10, h: 40, align: "center" }, bar),
          ui.divider({}),
          body,
        ])
      })
    },
  })
}
