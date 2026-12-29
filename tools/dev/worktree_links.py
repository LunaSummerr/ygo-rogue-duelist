"""Links a worktree to main's ignored folders, unlinks it, and removes a worktree safely.

Worktrees under .claude/worktrees share main's big ignored folders (packages, Python, the synced game assets)
through Windows junctions. Deleting a worktree with `git worktree remove --force`, `rm -rf` or Remove-Item walks
into those junctions and deletes main's real files: on Dec 28 2026 that emptied main's node_modules and
android/web/public/assets. Always go through this tool.

    python tools/dev/worktree_links.py link <worktree>     junctions to main's shared folders
    python tools/dev/worktree_links.py unlink <worktree>   removes the junctions only (main is untouched)
    python tools/dev/worktree_links.py unlink --all        the same for every worktree under .claude/worktrees
    python tools/dev/worktree_links.py remove <worktree>   unlink, then `git worktree remove`
"""

import argparse
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORKTREES = ROOT / ".claude" / "worktrees"
# Main's ignored folders a worktree may borrow. Paths are relative to the repository root.
SHARED_FOLDERS = (
    "node_modules",
    "python",
    "runtime/ai",
    "dependencies",
    "android/web/node_modules",
    "android/web/vendor",
    "android/web/public/assets",
    "android/web/public/sound",
    "android/web/public/textures",
    "temp/build/packaged-assets",
)
# Junctions sit at most this deep below a worktree's root (dependencies/style-venv is the deepest seen).
JUNCTION_SEARCH_DEPTH = 5


def find_junctions(worktree):
    """Every junction or symlink inside the worktree, without walking into any of them."""
    found = []
    for folder, subfolders, _ in os.walk(worktree):
        depth = len(Path(folder).relative_to(worktree).parts)
        kept = []
        for name in subfolders:
            path = Path(folder) / name
            if os.path.isjunction(path) or path.is_symlink():
                found.append(path)
            elif name != ".git" and depth < JUNCTION_SEARCH_DEPTH:
                kept.append(name)
        subfolders[:] = kept
    return found


def unlink(worktree):
    """Deletes only the links; os.rmdir on a junction never touches its target."""
    for path in find_junctions(worktree):
        os.rmdir(path) if os.path.isjunction(path) else path.unlink()
        print("unlinked", path.relative_to(worktree))


def link(worktree):
    for relative in SHARED_FOLDERS:
        source, target = ROOT / relative, worktree / relative
        if not source.is_dir() or target.exists():
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            ["cmd", "/c", "mklink", "/J", str(target), str(source)],
            check=True,
            stdout=subprocess.DEVNULL,
        )
        print("linked", relative)


def remove(worktree):
    unlink(worktree)
    left = find_junctions(worktree)
    if left:
        sys.exit(f"refusing to remove {worktree}: junctions left {left}")
    subprocess.run(
        ["git", "worktree", "remove", "--force", str(worktree)], cwd=ROOT, check=True
    )
    print("removed", worktree)


def resolve(name):
    path = Path(name)
    if not path.is_absolute():
        path = WORKTREES / name if (WORKTREES / name).exists() else Path.cwd() / name
    path = path.resolve()
    if path == ROOT or WORKTREES not in path.parents:
        sys.exit(f"{path} is not a worktree under {WORKTREES}")
    return path


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("command", choices=("link", "unlink", "remove"))
    parser.add_argument("worktree", nargs="?")
    parser.add_argument("--all", action="store_true", help="unlink every worktree")
    args = parser.parse_args()
    if args.all:
        if args.command != "unlink":
            sys.exit("--all only works with unlink")
        targets = [path for path in WORKTREES.iterdir() if path.is_dir()]
    elif args.worktree:
        targets = [resolve(args.worktree)]
    else:
        parser.error("name a worktree or pass --all")
    action = {"link": link, "unlink": unlink, "remove": remove}[args.command]
    for worktree in targets:
        action(worktree)


if __name__ == "__main__":
    main()
