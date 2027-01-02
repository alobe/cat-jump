"""Publish main and its generated Pages tree together, without switching branches."""
import argparse
import os
from pathlib import Path
import subprocess
import tempfile

from build import ROOT, GAMES, render, archive


def git(*args, data=None, env=None):
    return subprocess.run(["git", *args], cwd=ROOT, input=data, env=env,
                          stdout=subprocess.PIPE, check=True).stdout.decode().strip()


def outputs(source):
    for name, folder in GAMES.items():
        yield folder + "index.html", render(name, source)
        yield folder + "cdn.html", render(name, source, cdn=True)
        yield folder + name + ".zip", archive(name, render(name))


def publish(dry_run):
    if git("branch", "--show-current") != "main" or git("status", "--porcelain"):
        raise SystemExit("Commit your source changes on main before publishing.")
    git("fetch", "--quiet", "origin", "main", "gh-pages")
    source = git("rev-parse", "HEAD")
    previous = git("rev-parse", "origin/gh-pages")
    git("merge-base", "--is-ancestor", "origin/main", source)
    files = dict(outputs(source))

    # A previous release is a source commit plus only the generated files.
    # Stop if someone edited the published branch independently.
    if git("merge-base", previous, source) != previous:
        base = git("rev-parse", previous + "^1")
        git("merge-base", "--is-ancestor", base, source)
        changes = git("diff", "--name-only", base, previous, "--", ".", ":(exclude)mac-share").splitlines()
        generated = git("log", "-1", "--format=%s", previous).startswith("Publish games from ")
        if not generated or set(changes) - files.keys() or git("ls-tree", previous, "--", "mac-share"):
            raise SystemExit("Unexpected gh-pages changes. Review them before publishing.")

    # Use a temporary index so the local checkout stays usable for development.
    # The published HTML pins the source commit, avoiding circular self-hashes.
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, GIT_INDEX_FILE=str(Path(tmp) / "index"))
        git("read-tree", source, env=env)
        # The Mac controller needs its local server and isn't a Pages entry point.
        git("rm", "-rq", "--cached", "--ignore-unmatch", "--", "mac-share", env=env)
        for path, contents in files.items():
            oid = git("hash-object", "-w", "--stdin", data=contents)
            git("update-index", "--add", "--cacheinfo", "100644", oid, path, env=env)
        tree = git("write-tree", env=env)
    if tree == git("rev-parse", previous + "^{tree}"):
        print("Already published", source)
        return
    print("Source", source, "Pages tree", tree)
    if dry_run:
        return
    parents = ["-p", source]
    if git("merge-base", previous, source) != previous:
        parents.extend(["-p", previous])
    site = git("commit-tree", tree, *parents, "-m", "Publish games from " + source)
    git("push", "--atomic", "origin", source + ":refs/heads/main", site + ":refs/heads/gh-pages")
    print("Published", site)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true", help="Build and check the tree without pushing")
    publish(parser.parse_args().dry_run)
