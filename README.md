# OpenCode File Explorer

Browse a local or SSH workspace in OpenCode Desktop on macOS. Copy a remote path without opening the file, download a file through a native Save dialog, or edit text in the standard OpenCode file tab.

[中文说明](#中文说明)

## Install

Tested with OpenCode Desktop 2.6.7 on macOS (Psychoscript contract 1.23). Install Xcode Command Line Tools for `swiftc` and `/usr/bin/python3`. Remote editing requires Python 3.7+ on the SSH host.

```sh
git clone https://github.com/MichaelSou1/opencode-file-explorer.git
cd opencode-file-explorer
/usr/bin/python3 install.py
```

The installer builds the Swift download helper and installs the plugin under `~/.config/opencode/plugins/file-explorer`. Set `OPENCODE_CONFIG_DIR` to use a custom configuration directory.

1. Copy the absolute path printed by the installer into the `plugins` array of your global `opencode.json` or `opencode.jsonc`. Keep existing entries. For example, replace the example path below with the printed path.
   ```json
   {
     "plugins": ["/absolute/path/to/plugins/file-explorer"]
   }
   ```
2. Open OpenCode Desktop and enable **Explorer** when prompted. It uses `servers` to identify the current connection and `process` to run local helpers for editing and downloads.
3. In a session, select **+ → Explorer** in the side panel.

For SSH projects, use the same name in OpenCode as the host alias in your Mac's `~/.ssh/config`. Check that `ssh -o BatchMode=yes my-host python3 --version` works with your alias. File operations open a separate SSH connection to that name. Verify it points to the intended machine before editing.

## Use

- **Single-click** to select a file or expand a directory. **Double-click** to open a file.
- **Right-click → Copy Path / Copy Relative Path** uses the tree entry alone. Remote paths land on the Mac clipboard.
- **Download to This Computer…** streams a remote file to a temporary file beside the chosen destination. The helper replaces the destination after SSH succeeds.
- **⌘S** or **Save** writes to the original location. If the file changed on disk since loading, the editor refuses to overwrite it. Copy any edits you want to keep before using **Reload**.
- **Preview / Edit** switches between rendered Markdown and source. The editor also handles files opened through OpenCode's built-in file tree.

### Limits

The editor accepts UTF-8 text up to **2 MiB**, including TXT, Markdown, HTML, Python, C/C++, CUDA, JavaScript, TypeScript, shell scripts, YAML, JSON, LaTeX and BibTeX. See [editor.js](editor.js) for all extensions. JSONL stays outside the editor. The size limit does not apply to path copying or downloads.

Save before quitting or updating. Unsaved edits live in memory. To update, run `git pull --ff-only` and rerun the installer. To uninstall, remove the plugin entry from your configuration and remove the installed plugin directory.

## 中文说明

在 macOS 的 OpenCode Desktop 里浏览本机和 SSH 项目。右键复制路径无需读取文件内容，适合大型数据文件。远端文件可以直接下载到 Mac。

1. 按 [Install](#install) 中的命令克隆仓库并编译安装。需要 Xcode 命令行工具。安装脚本会打印插件的绝对路径，将它加入全局配置文件的 `plugins` 数组，保留已有插件。
2. 打开 OpenCode Desktop，确认启用 Explorer。插件用 `servers` 识别当前连接，用 `process` 调用本机 Python、SSH 和 macOS 保存对话框。
3. 在会话右侧点击 **+ → Explorer**。远端项目请确保 OpenCode 中的服务器名称与 Mac 的 SSH 别名一致，支持免交互登录，远端安装了 Python 3.7 或更新版本。
4. 双击文件直接编辑，按 **⌘S** 写回原文件。Markdown 可用 **Preview / Edit** 切换预览和源码。若磁盘内容已变更，保存会停止，请先复制自己的修改，再用 **Reload** 重新加载。

编辑器支持 2 MiB 以内的 UTF-8 文本。未保存的修改只保留在内存里，退出或更新前请先保存。复制路径和下载不受编辑大小限制。

## License

[MIT License](LICENSE) © 2026 MichaelSou1
