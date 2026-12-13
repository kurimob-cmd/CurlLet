#!/usr/bin/env python3
"""Generate index.html from index.template.html + payload.js.

The distribution page embeds curlletMain's source so the full bookmarklet
can be built from Function.prototype.toString, exactly like Interceptlet.
payload.js is the single source of truth for the panel code.
"""
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
payload = (root / "payload.js").read_text(encoding="utf-8")
template = (root / "index.template.html").read_text(encoding="utf-8")

marker = "// Auto-run when loaded via the short loader bookmarklet"
idx = payload.find(marker)
if idx < 0:
    sys.exit("autorun marker not found in payload.js")
main_src = payload[:idx].rstrip() + "\n"
if "function curlletMain()" not in main_src:
    sys.exit("curlletMain not found in payload.js")
if "</script" in main_src:
    sys.exit("payload contains </script, cannot embed")

if "/*__CURLLET_MAIN__*/" not in template:
    sys.exit("placeholder not found in index.template.html")
out = template.replace("/*__CURLLET_MAIN__*/", main_src)
(root / "index.html").write_text(out, encoding="utf-8")

loader = re.search(r'var loader = (.*?);\n', out, re.S)
print(f"index.html: {len(out.encode())} bytes")
print(f"payload.js: {len(payload.encode())} bytes")
