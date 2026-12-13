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
PRIVATE = re.compile(r"(?i)(?:^|/)(?:base\.yaml|secrets\.yaml|local/|providers/|profiles/|订阅来源/)")


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def findings(data):
    for category, pattern in CHECKS.items():
        for match in re.finditer(pattern, data):
            yield category, data.count(b"\n", 0, match.start()) + 1


def main():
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
    tracked = git("ls-files", "-z").decode("utf8").split("\0")
    for relative in filter(None, tracked):
        path = ROOT / relative
        if PRIVATE.search(relative) or path.is_symlink() or ROOT not in path.resolve().parents:
            print("unexpected private or linked path in index")
            count += 1
            continue
        for category, line in findings(path.read_bytes()):
            print(f"{category} {relative} L{line}")
            count += 1
    shallow = git("rev-parse", "--is-shallow-repository").strip() == b"true"
    print(f"objects={len(types)} tracked={len(tracked)-1} shallow={shallow} matches={count}")
    return int(count > 0 or shallow)


if __name__ == "__main__":
    sys.exit(main())
