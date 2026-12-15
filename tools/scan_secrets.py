import re
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CHECKS = {
    "proxy-uri": rb"(?i)\b(?:ssr?|vmess|vless|trojan|hysteria2?|tuic|wireguard)://[^\s'\"`]{6,}",
    "credential-query": rb"(?i)[?&](?:token|auth|access_token|apikey|api_key|key|password)=[a-z0-9%._+/-]{8,}",
    "subscription-path": rb"(?i)https?://[^\s'\"`]+/(?:api/v\d+/client/subscribe|sub(?:scribe)?/[a-z0-9_-]{12,})",
    "url-auth": rb"(?i)https?://[^/:\s]+:[^\s/@]+@",
    "key-material": rb"-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----",
    "access-key": rb"\b(?:gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[a-zA-Z0-9_]{40,}|AKIA[A-Z0-9]{16})",
    "credential-field": rb"(?im)^\s*['\"]?(?:password|uuid|secret|token|private-key)['\"]?\s*[:=]\s*['\"]?[a-z0-9+/_=-]{12,}",
    "node-endpoint": rb"(?im)^\s*(?:-\s+)?server:\s*(?!127\.0\.0\.1\b|localhost\b)[a-z0-9.-]+\.[a-z0-9-]+\s*$",
}
PRIVATE = re.compile(
    r"(?i)(?:^|/)(?:(?:local|providers|profiles|private|cache|input|output|backup|backups|"
    r"flclash|mihomo|订阅来源)/|(?:base|secrets|policy|merge[^/]*|[^/]+\.local)\.ya?ml$"
    # Merge 文件的任何变体：Merge.yaml.bak、Merge.bak.yaml、Merge.yml.orig
    r"|merge[^/]*\.ya?ml[^/]*$"
    r"|secrets\.[^/]+$|subscription\.txt$)"
    r"|\.(?:db|sqlite3?)(?:-(?:wal|shm|journal))?$|\.(?:db|sqlite3?|json)$"
)
PUBLIC_YAML = re.compile(
    r"(?:rules/(?:[a-z-]+\.yaml|index\.yml)|base\.example\.yaml|dist/server-policy\.yaml|"
    r"examples/server-provider\.example\.yaml|\.github/workflows/[^/]+\.ya?ml)"
)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def findings(data):
    for category, pattern in CHECKS.items():
        for match in re.finditer(pattern, data):
            yield category, data.count(b"\n", 0, match.start()) + 1


def private_path(relative):
    return bool(PRIVATE.search(relative) or (
        relative.lower().endswith((".yaml", ".yml")) and not PUBLIC_YAML.fullmatch(relative)
    ))


def main():
    tracked = set(git("ls-files", "-z").decode("utf8").split("\0")) - {""}
    names = git("log", "--all", "--full-history", "-m", "--name-only",
                "--no-renames", "--format=", "-z")
    paths = tracked.union(names.decode("utf8").split("\0")) - {""}
    blocked = sum(private_path(relative) for relative in paths)
    if blocked:
        print(f"blocked_paths={blocked} scan incomplete")
        return 1
    for relative in tracked:
        path = ROOT / relative
        if path.resolve() != path or not path.is_file():
            print("linked or missing tracked file, scan incomplete")
            return 1
    history = git("rev-list", "--all", "--objects", "--no-object-names").splitlines()
    query = b"\n".join(history) + b"\n"
    types = subprocess.check_output(
        ["git", "cat-file", "--batch-check=%(objectname) %(objecttype)"],
        input=query, cwd=ROOT,
    ).splitlines()
    count = 0
    for item in types:
        oid, kind = item.decode("ascii").split()
        if kind == "tree":
            continue
        if kind not in {"blob", "commit", "tag"}:
            raise RuntimeError("incomplete Git history")
        for category, line in findings(git("cat-file", kind, oid)):
            print(f"{category} {oid[:12]} L{line}")
            count += 1
    for relative in sorted(tracked):
        for category, line in findings((ROOT / relative).read_bytes()):
            print(f"{category} {relative} L{line}")
            count += 1
    shallow = git("rev-parse", "--is-shallow-repository").strip() == b"true"
    print(f"paths={len(paths)} objects={len(types)} tracked={len(tracked)} shallow={shallow} matches={count}")
    return int(count > 0 or shallow)


if __name__ == "__main__":
    sys.exit(main())
