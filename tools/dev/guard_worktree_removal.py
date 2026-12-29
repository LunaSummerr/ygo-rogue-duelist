"""Claude Code PreToolUse hook: refuses shell commands that delete a worktree directly.

A worktree's junctions lead into main's folders, so `git worktree remove`, `rm -rf` or Remove-Item on it deletes
main's real files (Dec 28 2026: main's node_modules and android/web/public/assets). Such commands must go through
tools/dev/worktree_links.py remove, which unlinks the junctions first. Registered in .claude/settings.json for the
Bash and PowerShell tools; exit code 2 blocks the command and shows the reason.
"""

import json
import re
import sys

SAFE_TOOL = "tools/dev/worktree_links.py"
DANGEROUS = (
    re.compile(r"\bgit\b[^\n;|&]*\bworktree\s+(remove|prune)\b", re.I),
    re.compile(r"\b(rm|rmdir|del|rd|Remove-Item|ri)\b[^\n;|&]*worktrees", re.I),
    re.compile(r"\bshutil\.rmtree\b[^\n]*worktrees", re.I),
)


def main():
    try:
        command = json.load(sys.stdin).get("tool_input", {}).get("command", "")
    except ValueError:
        return
    if SAFE_TOOL in command.replace("\\", "/"):
        return
    if any(pattern.search(command) for pattern in DANGEROUS):
        print(
            "Blocked: deleting a worktree directly follows its junctions into main and deletes main's files. "
            f"Use: python/python.exe -B {SAFE_TOOL} remove <worktree> (or `unlink` to keep the folder).",
            file=sys.stderr,
        )
        sys.exit(2)


if __name__ == "__main__":
    main()
