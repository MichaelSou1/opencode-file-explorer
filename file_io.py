"""UTF-8 editor transport for local workspaces and macOS SSH aliases."""
import json
import re
import subprocess
import sys

# File names and content travel only over stdin. The remote needs Python 3.
worker = r"""
import json, os, stat, sys, tempfile
from pathlib import Path

def run():
    req = json.load(sys.stdin.buffer)
    root = Path(req["root"]).resolve(strict=True)
    path = Path(req["path"]).resolve(strict=True)
    path.relative_to(root)
    info = path.stat()
    if not stat.S_ISREG(info.st_mode):
        raise ValueError("Select a regular file")
    limit = 2 * 1024 * 1024
    if info.st_size > limit:
        raise ValueError("File exceeds the 2 MiB editor limit")
    with path.open("rb") as f:
        data = f.read(limit + 1)
    if len(data) > limit or b"\0" in data:
        raise ValueError("Not an editable text file")
    if "text" not in req:
        return {"text": data.decode("utf-8")}
    if data != req["original"].encode("utf-8"):
        raise ValueError("File changed on disk. Copy your edits before reloading.")
    text = req["text"].encode("utf-8")
    if len(text) > limit:
        raise ValueError("Edited text exceeds 2 MiB")
    temp = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    try:
        with temp:
            temp.write(text)
            os.fchmod(temp.fileno(), stat.S_IMODE(info.st_mode))
        os.replace(temp.name, path)
    finally:
        if os.path.exists(temp.name):
            os.unlink(temp.name)
    return {"saved": True}

try:
    print(json.dumps(run(), ensure_ascii=False))
except Exception as exc:
    sys.exit(str(exc))
"""

host = sys.argv[1]
if host == "local":
    exec(worker)
elif re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.@-]*", host):
    cmd = "python3 -X utf8 -c '" + worker.replace("'", "'\\''") + "'"
    sys.exit(subprocess.call(["/usr/bin/ssh", "-T", "-o", "BatchMode=yes",
                              "-o", "ConnectTimeout=8", host, cmd]))
else:
    sys.exit("Expected a configured SSH alias")
