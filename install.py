"""Build and install the macOS helpers and OpenCode GUI plugin."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile


def install():
    source = Path(__file__).resolve().parent
    config = Path(os.environ.get("OPENCODE_CONFIG_DIR") or Path.home() / ".config/opencode")
    target = config.resolve() / "plugins/file-explorer"
    if target == source:
        raise SystemExit("Clone the repository outside the plugin directory first.")

    target.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        stage = Path(tmp)
        subprocess.run(["swiftc", str(source / "download.swift"), "-o", str(stage / "download")],
                       check=True)
        paths = {"fileIO": str(target / "file_io.py"), "download": str(target / "download")}
        (stage / "paths.js").write_text("module.exports = " + json.dumps(paths) + "\n")
        for name in ("file_io.py", "editor.js", "init.js", "plugin.toml"):
            shutil.copyfile(source / name, stage / name)
        for name in ("download", "file_io.py", "paths.js", "editor.js", "init.js", "plugin.toml"):
            (stage / name).replace(target / name)

    print("Installed", target)
    print("Add this path to the plugins array in your OpenCode config if missing.")
    print(json.dumps(str(target)))


if __name__ == "__main__":
    install()
