import ipaddress
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import yaml

import clash

sys.path.insert(0, str(clash.BASE_DIR / "tools"))
import refresh_merge as tool  # noqa: E402

COPIES = ("tools/refresh_merge.py", "clash.py", "dist/override.js")
# 合成基座：三个互不相同的占位来源，不含任何真实地址。
BASE = """x-flclash-multisub: true
mode: rule
x-flclash-policy:
  ai-priority: [gw1, gw2]
  bulk-default: nano
  bulk-manual: [nano]
  bulk-auto-fallback: false
proxy-providers:
  gw1:
    type: http
    url: "https://one.example.com/feed"
    interval: 86400
  gw2:
    type: http
    url: https://two.example.com/feed
    interval: 86400
  nano:
    type: http
    url: https://three.example.com/feed
    interval: 86400
proxy-groups: []
rules:
  - MATCH,REJECT
"""
SPLIT = "proxy-providers:\n"
ONE = '    url: "https://one.example.com/feed"\n'
TWO = "    url: https://two.example.com/feed\n"
URL_LINES = [
    '    url: "https://one.example.com/feed"',
    "    url: https://two.example.com/feed",
    "    url: https://three.example.com/feed",
]
SOURCE_ORDER = ["type", "url", "interval", "proxy", "path", "override",
                "exclude-filter", "exclude-type", "health-check"]
BANK = "DOMAIN-SUFFIX,cmbchina.com,DIRECT"
GOOGLE = "DOMAIN-SUFFIX,google,Ai+"
FINAL = "MATCH,漏网之鱼"
SCRIPT_RULE = "DOMAIN-SUFFIX,chatgpt.com,Ai+"
HAND_GROUP = "  - name: Mine\n    type: select\n    proxies: [DIRECT]\n"
# 合成的节点地址拆成两段写：密钥扫描按字面匹配，测试文件里就不会出现完整的节点地址。主机名都是保留的示例域名。
TROJAN = "trojan" + "://account@node.example.net:443"
SS = "ss" + "://YWVzLTEyOC1nY206dGVzdA@node.example:8388"


def in_header(text):
    """把 text 写到文件头末尾，也就是 proxy-providers: 的前一行。"""
    return BASE.replace(SPLIT, text + SPLIT, 1)


def with_extras(*extras):
    return in_header("x-flclash-extra-rules:\n" + "".join("  - " + extra + "\n" for extra in extras))


def add_extras(text, *extras):
    """把附加规则追加到文件头。text 通常是已经生成过的文件。"""
    lines = "".join("  - " + extra + "\n" for extra in extras)
    if re.search(r"(?m)^x-flclash-extra-rules:", text.split(SPLIT, 1)[0]):
        return text.replace(SPLIT, lines + SPLIT, 1)
    return text.replace(SPLIT, "x-flclash-extra-rules:\n" + lines + SPLIT, 1)


def swap_groups(text):
    """调换生成结果里前两个分组的位置。"""
    lines = text.split("\n")
    starts = [number for number, line in enumerate(lines) if line.startswith("  - name:")]
    end = lines.index("rules:")
    first, second = lines[starts[0]:starts[1]], lines[starts[1]:end]
    return "\n".join(lines[:starts[0]] + second + first + lines[end:])


def duplicate_group(text):
    """把生成结果里第一个分组原样再写一遍。"""
    lines = text.split("\n")
    starts = [number for number, line in enumerate(lines) if line.startswith("  - name:")]
    return "\n".join(lines[:starts[1]] + lines[starts[0]:starts[1]] + lines[starts[1]:])


def add_group(text):
    """在生成结果的分组列表末尾加一个手工分组。"""
    return text.replace("\nrules:\n", "\n" + HAND_GROUP + "rules:\n", 1)


class RefreshMergeTests(unittest.TestCase):
    """在临时目录里用合成基座运行 tools/refresh_merge.py，不读取私有文件。"""

    def setUp(self):
        if not shutil.which("node"):
            self.skipTest("node is required")
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        for relative in COPIES:
            target = self.root / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(clash.BASE_DIR / relative, target)
        (self.root / "private").mkdir()
        self.target = self.root / "private" / "Merge.yaml"

    def run_tool(self, *args):
        return subprocess.run(
            [sys.executable, "tools/refresh_merge.py", *args], cwd=self.root,
            capture_output=True, encoding="utf8", env=dict(os.environ, PYTHONUTF8="1"),
        )

    def write(self, text=BASE):
        self.target.write_bytes(text.encode("utf8"))
        return self.target.read_bytes()

    def text(self):
        return self.target.read_text(encoding="utf8")

    def data(self):
        return yaml.safe_load(self.text())

    def generate(self, text=BASE):
        """从给定的原始基座生成一次，返回生成后的文本。"""
        self.write(text)
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        return self.text()

    def url_lines(self):
        block = self.text().split("proxy-groups:")[0]
        return [line for line in block.splitlines() if line.startswith("    url:")]

    def assert_stops(self, text, message, *args):
        """以 text 为文件内容运行工具：应当停止、不写入，输出含 message 且不含来源地址。"""
        self.write(text)
        result = self.run_tool(*args)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn(message, result.stdout)
        self.assertNotIn("example.com/feed", result.stdout + result.stderr)
        self.assertEqual(self.target.read_bytes(), text.encode("utf8"))
        return result

    def test_generates_body_and_keeps_source_lines(self):
        self.write()
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        data = self.data()
        self.assertEqual(self.url_lines(), URL_LINES)
        self.assertEqual([group["name"] for group in data["proxy-groups"]][:4],
                         ["Ai+", "学术访问", "大流量", "漏网之鱼"])
        self.assertEqual(data["__flclashRules"], {
            "applied": True, "version": "1.4.0", "mode": "multi-provider",
            "rules": len(data["rules"]), "warnings": [],
        })
        # __flclashMerge 记录附加规则、脚本输出的指纹和文件体的指纹，放在文件末尾。
        marker = data["__flclashMerge"]
        self.assertEqual(list(data)[-2:], ["__flclashRules", "__flclashMerge"])
        self.assertEqual(sorted(marker), ["body", "extra-rules", "script"])
        self.assertEqual(marker["extra-rules"], [])
        for key in ("script", "body"):
            self.assertRegex(marker[key], r"^[0-9a-f]{16}$")
        self.assertEqual(data["rules"][-1], FINAL)
        for provider in data["proxy-providers"].values():
            self.assertEqual(list(provider), SOURCE_ORDER)
        generated = self.target.read_bytes()
        self.assertFalse(generated.startswith(b"\xef\xbb\xbf"))
        self.assertNotIn(b"\r", generated)
        again = self.run_tool()
        self.assertEqual(again.returncode, 0, again.stdout)
        self.assertIn("已是最新", again.stdout)
        self.assertEqual(self.target.read_bytes(), generated)
        self.assertEqual(self.run_tool("--check").returncode, 0)
        self.assertNotIn("example.com/feed", again.stdout)

    def test_extra_rules_precede_final_match(self):
        self.generate(with_extras(BANK, GOOGLE))
        data = self.data()
        self.assertEqual(data["rules"][-3:], [BANK, GOOGLE, FINAL])
        self.assertEqual(data["__flclashRules"]["rules"], 157)
        self.assertEqual(len(data["rules"]), 159)
        self.assertEqual(data["__flclashMerge"]["extra-rules"], [BANK, GOOGLE])
        # 摘要里的脚本条数是脚本注入的条数，不含附加规则。
        self.assertIn("159 条规则（脚本 157 条，附加 2 条）", self.run_tool().stdout)
        # 从文件头删掉一条附加规则后，旧文件体里的那一条随之消失，不算手工规则。
        self.write(self.text().replace("  - " + GOOGLE + "\n", "", 1))
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.data()["rules"][-2:], [BANK, FINAL])
        # 标记块缺损（这里少了 script 一行）时没有指纹可比：分组和规则与生成结果逐字相同才直接补全标记。
        fingerprint = self.data()["__flclashMerge"]["script"]
        current = self.text()
        legacy = re.sub(r"(?m)^  script: [0-9a-f]{16}\n", "", current, count=1)
        self.assertNotIn("script:", legacy)
        self.write(legacy)
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), current)
        marker = self.data()["__flclashMerge"]
        self.assertEqual(marker["extra-rules"], [BANK])
        self.assertEqual(marker["script"], fingerprint)
        self.assertRegex(marker["body"], r"^[0-9a-f]{16}$")
        self.assertEqual(self.run_tool("--check").returncode, 0)
        # 标记块缺损，分组又对不上：分不清差异来自哪里，须确认后才覆盖。
        self.assert_stops(add_group(legacy), "分组和规则也有手工改动")
        self.write(add_group(legacy))
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), current)

    def test_accepts_ip_extras_with_masks(self):
        extras = ["IP-CIDR,203.0.113.0/24,REJECT,no-resolve", "IP-CIDR6,2001:db8::/32,大流量"]
        self.generate(with_extras(*extras))
        self.assertEqual(self.data()["rules"][-3:], extras + [FINAL])
        self.assertEqual(self.data()["__flclashMerge"]["extra-rules"], extras)
        # 落盘时写成规范形式：域名统一小写，网段写成网络地址。文件头保持使用者写的样子。
        written = ["IP-CIDR,203.0.113.9/24,DIRECT", "IP-CIDR6,2001:DB8::/32,REJECT", "DOMAIN-SUFFIX,Example.COM,DIRECT"]
        self.generate(with_extras(*written))
        normalized = ["IP-CIDR,203.0.113.0/24,DIRECT", "IP-CIDR6,2001:db8::/32,REJECT",
                      "DOMAIN-SUFFIX,example.com,DIRECT"]
        self.assertEqual(self.data()["rules"][-4:], normalized + [FINAL])
        self.assertEqual(self.data()["__flclashMerge"]["extra-rules"], normalized)
        self.assertIn("  - " + written[2] + "\n", self.text().split(SPLIT, 1)[0])
        self.assertEqual(self.run_tool("--check").returncode, 0)

    def test_rejects_unusable_extras(self):
        cases = [
            # 附加规则排在全部脚本规则之后，被前面任何一条覆盖都不会生效。域名不区分大小写。
            (["DOMAIN-SUFFIX,google.com,Ai+"], "已被 DOMAIN-SUFFIX,google.com,Ai+ 覆盖"),
            (["DOMAIN-SUFFIX,GOOGLE.com,Ai+"], "已被 DOMAIN-SUFFIX,google.com,Ai+ 覆盖"),
            (["DOMAIN,dl.google.com,DIRECT"], "已被 DOMAIN,dl.google.com,大流量 覆盖"),
            (["IP-CIDR,10.1.2.0/24,REJECT,no-resolve"], "已被 IP-CIDR,10.0.0.0/8,DIRECT,no-resolve 覆盖"),
            (["IP-CIDR6,fd12::/64,REJECT,no-resolve"], "已被 IP-CIDR6,fc00::/7,DIRECT,no-resolve 覆盖"),
            # 附加规则之间同样首条命中生效；条件相同就重复，与目标无关。
            (["DOMAIN-SUFFIX,example.com,DIRECT", "DOMAIN,a.example.com,REJECT"],
             "已被 DOMAIN-SUFFIX,example.com,DIRECT 覆盖"),
            (["DOMAIN-KEYWORD,example,DIRECT", "DOMAIN,www.example.com,REJECT"],
             "已被 DOMAIN-KEYWORD,example,DIRECT 覆盖"),
            (["DOMAIN-SUFFIX,example.com,DIRECT", "DOMAIN-SUFFIX,example.com,REJECT"], "条件重复"),
            (["DOMAIN,Example.com,DIRECT", "DOMAIN,example.com,REJECT"], "条件重复"),
            # 类型、目标、no-resolve 和取值。
            (["DOMAIN-SUFFIX,example.com,NoSuchGroup"], "目标须为"),
            # 指向内部子组会绕过界面上的手选。
            (["DOMAIN-SUFFIX,example.com,美国·gw1"], "目标须为"),
            (["DOMAIN-SUFFIX,example.com,DIRECT,no-resolve"], "只有 IP 规则可以带 no-resolve"),
            (["PROCESS-NAME,example.exe,DIRECT"], "类型须为"),
            (["DOMAIN-SUFFIX,example.com,DIRECT,extra"], "无法识别"),
            (["DOMAIN-SUFFIX,example.com"], "无法识别"),
            (["DOMAIN-KEYWORD,,DIRECT"], "无法识别"),
            (["IP-CIDR,203.0.113.0,DIRECT"], "不合法"),  # 缺掩码
            (["IP-CIDR,203.0.113.0/33,DIRECT"], "不合法"),
            (["IP-CIDR,::1/128,DIRECT"], "不合法"),  # 协议族与类型不符
            (["IP-CIDR6,203.0.113.0/24,DIRECT"], "不合法"),
            (["DOMAIN-SUFFIX,.example.com,DIRECT"], "不合法"),
            (["DOMAIN-SUFFIX,example.com.,DIRECT"], "不合法"),
            (["DOMAIN,exa mple.com,DIRECT"], "不合法"),
            (["DOMAIN-KEYWORD,exa mple,DIRECT"], "不合法"),
            # 域名每段以字母、数字或下划线开头和结尾，只用 ASCII；关键字不能夹带空格或不可见字符。
            (["DOMAIN-SUFFIX,a..b.com,DIRECT"], "不合法"),
            (["DOMAIN-SUFFIX,-bad-.com,DIRECT"], "不合法"),
            (["DOMAIN-SUFFIX,bad-.com,DIRECT"], "不合法"),
            (["DOMAIN-SUFFIX,ｇoogle.com,DIRECT"], "Punycode"),
            (["DOMAIN-SUFFIX,gоogle.com,DIRECT"], "Punycode"),
            (["DOMAIN-KEYWORD,google​,DIRECT"], "关键字只能由可打印的 ASCII"),
            # no-resolve 只能写在最后。
            (["IP-CIDR,203.0.113.0/24,DIRECT,no-resolve,extra"], "无法识别"),
        ]
        for extras, message in cases:
            with self.subTest(extras=extras):
                self.assert_stops(with_extras(*extras), message)

    def test_empty_extras_mean_none(self):
        for text in (in_header("x-flclash-extra-rules:\n"), in_header("x-flclash-extra-rules: []\n"),
                     in_header("x-flclash-extra-rules:   # 以后再写\n")):
            with self.subTest(text=text[-40:]):
                self.generate(text)
                self.assertEqual(self.data()["__flclashMerge"]["extra-rules"], [])
        self.assert_stops(in_header("x-flclash-extra-rules: none\n"), "x-flclash-extra-rules 必须是列表")
        self.assert_stops(with_extras("[a, b]"), "第 1 条附加规则须是非空字符串")

    def test_redacts_addresses_in_errors(self):
        # 带 ? 和 = 的文本不像规则，整条不回显。
        pasted = "IP-CIDR,https://sub.example.org/x?token=abc,DIRECT"
        result = self.assert_stops(with_extras(pasted), "不像规则的文本（原文未回显）")
        for part in ("example.org", "token=abc"):
            self.assertNotIn(part, result.stdout + result.stderr)
        for pasted, hidden in (("DOMAIN,foo,token=abc123def456", "abc123def456"),
                               ("DOMAIN,foo,code=mySecretValue99", "mySecretValue99"),
                               ("DOMAIN,admin:user@host.example,Nope", "user@host.example")):
            with self.subTest(pasted=pasted[:12]):
                result = self.assert_stops(with_extras(pasted), "不像规则的文本（原文未回显）")
                self.assertNotIn(hidden, result.stdout + result.stderr)
        # 像规则的文本回显，但其中的地址和令牌换成 <已隐去>：不带协议头的订阅路径、IP 加端口加路径、
        # 很长的数字串、分段写的令牌和 UUID 的样子。隐去的范围一直延伸到空白，后面的目标字段不单独保留。
        for pasted, hidden in (("DOMAIN,sub.example.net/api/v1/client/subscribe,Nope", "sub.example.net"),
                               ("DOMAIN,203.0.113.10:8443/sub/abc123,Nope", "203.0.113.10"),
                               ("DOMAIN,12345678901234567890123456789012,Nope", "1234567890123"),
                               ("DOMAIN,abcdefghijklmnopqrstuvwxyzabcdef,Nope", "abcdefghijklmnopqrst"),
                               ("DOMAIN,ghp_123456_abcdef_789012_ghijkl,Nope", "ghp_123456"),
                               ("DOMAIN,ab12-cd34-ef56-gh78-ij90,Nope", "cd34-ef56"),
                               ("DOMAIN,6ba7b810-9dad-11d1-80b4-00c04fd430c8,Nope", "9dad-11d1")):
            with self.subTest(pasted=pasted[:16]):
                result = self.assert_stops(with_extras(pasted), "第 1 条附加规则")
                self.assertIn("'DOMAIN,<已隐去>", result.stdout)
                self.assertNotIn(hidden, result.stdout + result.stderr)
        # 普通的网段和域名照常回显，便于对照修改。
        result = self.assert_stops(with_extras("IP-CIDR,203.0.113.5,DIRECT"), "IP 规则须带掩码")
        self.assertIn("'IP-CIDR,203.0.113.5,DIRECT'", result.stdout)
        result = self.assert_stops(with_extras("DOMAIN-SUFFIX,Example.ORG,Nope"), "目标须为")
        self.assertIn("'DOMAIN-SUFFIX,Example.ORG,Nope'", result.stdout)

    def test_does_not_echo_unparsed_text(self):
        # 不像规则的文本多半是误粘贴的地址或口令：只报告长度。像规则的文本回显，但隐去其中的地址和令牌。
        for pasted in (TROJAN, "sub.example.net/api/v1/client/subscribe",
                       "https://sub.example.org/x", "node.example.net:443"):
            with self.subTest(pasted=pasted[:8]):
                result = self.assert_stops(with_extras(pasted), "不像规则的文本（原文未回显）")
                self.assertNotIn("example", result.stdout + result.stderr)
        result = self.assert_stops(with_extras("DOMAIN,foo,token=abc123def456"), "目标须为")
        self.assertIn("不像规则的文本（原文未回显）", result.stdout)
        self.assertNotIn("abc123def456", result.stdout + result.stderr)
        # 文件体里手写的不像规则的条目同样不回显。
        generated = self.generate()
        manual = generated.replace("  - " + FINAL, "  - " + TROJAN.rsplit(":", 1)[0] + "\n  - " + FINAL)
        result = self.assert_stops(manual, "1 条工具无法复现的规则")
        self.assertNotIn("node.example.net", result.stdout + result.stderr)
        # 第二条附加规则出错时报的是它自己的序号。
        self.assert_stops(with_extras(BANK, "DOMAIN-SUFFIX,example.com,NoSuchGroup"),
                          "第 2 条附加规则的目标须为")

    def test_stops_for_manual_rules_and_collapses_duplicates(self):
        generated = self.generate()
        manual = generated.replace("  - " + FINAL, "  - DOMAIN-SUFFIX,example.org,DIRECT\n  - " + FINAL)
        self.assert_stops(manual, "1 条工具无法复现的规则", "--check")
        self.assert_stops(manual, "1 条工具无法复现的规则")
        self.assert_stops(manual, "DOMAIN-SUFFIX,example.org,DIRECT")
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn("已按 --force 重建文件体", result.stdout)
        self.assertEqual(self.text(), generated)

        # 基线里已有的规则重复出现时不携带新信息，重新生成时收敛为一条。
        line = "  - " + SCRIPT_RULE
        self.assertIn(line, generated.splitlines())
        result = self.assert_stops(generated.replace(line, line + "\n" + line), "需要重新生成", "--check")
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn("清理了 1 条重复规则", result.stdout)
        self.assertEqual(self.text(), generated)

    def test_refuses_handwritten_body_without_marker(self):
        # 没有标记的文件不是本工具生成的：带了手工规则或手工分组都要停下，不能当作原始基座覆盖。
        handwritten = BASE.replace("  - MATCH,REJECT\n", "  - MATCH,REJECT\n  - DOMAIN,example.net,DIRECT\n")
        # 手工规则恰好与脚本规则同文时也不能吞掉。
        disguised = BASE.replace("  - MATCH,REJECT\n", "  - " + SCRIPT_RULE + "\n  - MATCH,REJECT\n")
        expected = self.generate()
        for text, message in ((handwritten, "1 条工具无法复现的规则"),
                              (disguised, "1 条工具无法复现的规则"),
                              (BASE.replace("proxy-groups: []\n", "proxy-groups:\n" + HAND_GROUP),
                               "没有成功的 __flclashRules 标记"),
                              # 把一条规则直接写在 rules: 后面，或者写成一个映射，同样不是空基座。
                              (BASE.replace("rules:\n  - MATCH,REJECT\n", 'rules: "DOMAIN,example.net,DIRECT"\n'),
                               "rules 不是规则列表"),
                              (BASE.replace("rules:\n  - MATCH,REJECT\n", "rules:\n  keep: example.net\n"),
                               "rules 不是规则列表")):
            with self.subTest(message=message):
                self.assert_stops(text, message)
                result = self.run_tool("--force")
                self.assertEqual(result.returncode, 0, result.stdout)
                self.assertEqual(self.text(), expected)
        # 去掉手工内容后就是原始基座，可以直接生成；没有写 rules: 的基座也一样。
        for base in (BASE, BASE.replace("rules:\n  - MATCH,REJECT\n", "")):
            self.assertEqual(self.generate(base), expected)

    def test_refuses_edited_groups_and_deleted_rules(self):
        generated = self.generate(with_extras(BANK))
        # 脚本没有变化时，文件体与生成结果的任何差异都是手工改动。
        edited = add_group(generated)
        self.assertNotEqual(edited, generated)
        self.assert_stops(edited, "1 个分组与上次生成的不一致")
        removed = generated.replace("  - " + SCRIPT_RULE + "\n", "", 1)
        result = self.assert_stops(removed, "1 条规则在上次生成后被删除或改动")
        self.assertIn(SCRIPT_RULE, result.stdout)
        changed = generated.replace(SCRIPT_RULE, "DOMAIN-SUFFIX,chatgpt.com,大流量", 1)
        self.assert_stops(changed, "1 条工具无法复现的规则")
        # 只在文件体里加了一行注释也会停下并指出行号：重新生成会丢掉它，须确认后才覆盖。
        noted = generated.replace("\nproxy-groups:\n", "\nproxy-groups:\n  # 我的备注\n", 1)
        self.assertNotEqual(noted, generated)
        line = noted[:noted.index("# 我的备注")].count("\n") + 1
        self.assert_stops(noted, f"第 {line} 行与生成结果不同", "--check")
        self.assert_stops(noted, f"第 {line} 行与生成结果不同")
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), generated)
        self.assertEqual(self.data()["rules"][-2:], [BANK, FINAL])
        self.assertEqual(self.run_tool("--check").returncode, 0)

    def test_stops_for_reordered_rules_and_groups(self):
        generated = self.generate()
        # 规则的先后决定哪条先命中：调换两条脚本规则的位置后停下，--force 之后恢复。
        lines = generated.split("\n")
        first = lines.index("  - " + SCRIPT_RULE)
        other = lines.index("rules:") + 1
        self.assertNotEqual(first, other)
        lines[first], lines[other] = lines[other], lines[first]
        swapped = "\n".join(lines)
        self.assertEqual(yaml.safe_load(swapped)["proxy-groups"], yaml.safe_load(generated)["proxy-groups"])
        self.assert_stops(swapped, "规则的先后顺序", "--check")
        self.assert_stops(swapped, "规则的先后顺序")
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), generated)
        # 分组同理：调换位置，或者把一个分组原样再写一遍，数量或顺序都对不上。
        for text in (swap_groups(generated), duplicate_group(generated)):
            with self.subTest(lines=len(text.split("\n"))):
                self.assert_stops(text, "分组的顺序或数量")
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), generated)
        # 只改写法也会停下：给一条规则加上引号、在文件体里插入空行，内容没变但与生成结果不同。
        quoted = generated.replace("  - " + SCRIPT_RULE + "\n", '  - "' + SCRIPT_RULE + '"\n', 1)
        self.assertEqual(yaml.safe_load(quoted), yaml.safe_load(generated))
        line = quoted[:quoted.index('"' + SCRIPT_RULE)].count("\n") + 1
        self.assert_stops(quoted, f"第 {line} 行与生成结果不同")
        blank = generated.replace("\nrules:\n", "\nrules:\n\n", 1)
        self.assertEqual(yaml.safe_load(blank), yaml.safe_load(generated))
        self.assert_stops(blank, "被手工改过")
        # 标记不完整（后面多出一行注释，或者整块被截掉）时无从确认分组和规则有没有被手改，须确认后才覆盖。
        truncated = generated[:generated.index("__flclashMerge:\n")]
        self.assert_stops(truncated, "__flclashMerge 标记不完整")
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), generated)
        self.assert_stops(generated + "# 文件末尾的备注\n", "__flclashMerge 标记不完整")
        self.assert_stops(generated.replace("  body:", "  b0dy:"), "__flclashMerge 标记不完整")
        self.assert_stops(re.sub(r"(?m)^  body: [0-9a-f]{16}\n", "", generated, count=1),
                          "__flclashMerge 标记不完整")

    def test_new_header_extra_with_body_noise_needs_no_force(self):
        generated = self.generate()
        line = "  - " + SCRIPT_RULE
        self.assertEqual(generated.count(line + "\n"), 1)
        # 文件头新加的附加规则还没有落盘，不能报成"被删除的规则"；同时存在的重复行照常收敛。
        self.write(add_extras(generated, BANK).replace(line, line + "\n" + line))
        result = self.run_tool("--check")
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn("需要重新生成", result.stdout)
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn("清理了 1 条重复规则", result.stdout)
        self.assertEqual(self.data()["rules"][-2:], [BANK, FINAL])
        # 文件末尾多出空行同理。
        self.write(self.text() + "\n\n")
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn("需要重新生成", result.stdout)
        self.assertNotIn("清理了", result.stdout)
        self.assertEqual(self.run_tool("--check").returncode, 0)
        # 新加的附加规则同时被写进了文件体的正确位置，不算手工改动。
        expected = self.generate(add_extras(generated, BANK, GOOGLE))
        both = add_extras(generated, BANK, GOOGLE).replace(
            "  - " + FINAL, "  - " + BANK + "\n  - " + GOOGLE + "\n  - " + FINAL, 1)
        self.write(both)
        self.assertEqual(self.run_tool().returncode, 0)
        self.assertEqual(self.text(), expected)
        # 手抄进文件体的同时还多出一行重复的脚本规则：文件体去掉重复行之后就是这次要写的内容，不算手工改动。
        pasted = add_extras(generated, BANK).replace("  - " + FINAL, "  - " + BANK + "\n  - " + FINAL, 1)
        self.write(pasted.replace(line, line + "\n" + line))
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn("清理了 1 条重复规则", result.stdout)
        self.assertEqual(self.text(), self.generate(add_extras(generated, BANK)))
        # 写错了位置则算调换顺序。
        self.assert_stops(add_extras(generated, BANK, GOOGLE).replace(
            "  - " + FINAL, "  - " + GOOGLE + "\n  - " + BANK + "\n  - " + FINAL, 1), "规则的先后顺序")

    def test_header_and_body_changed_together(self):
        plain = self.generate()
        generated = self.generate(with_extras(BANK))
        header, rest = generated.split(SPLIT, 1)
        body, block = rest.split(tool.MARKER_KEY + ":\n", 1)
        block = tool.MARKER_KEY + ":\n" + block
        line = "  - " + BANK + "\n"
        self.assertEqual(body.count(line), 1)
        self.assertIn("    - " + BANK + "\n", block)
        # 文件头删掉（或改掉）附加规则，文件体里对应的那一行也一并删掉（或改掉）：两处一致，不需要 --force。
        cases = ((header.replace("x-flclash-extra-rules:\n" + line, ""), "", plain),
                 (header.replace(BANK, GOOGLE), "  - " + GOOGLE + "\n", self.generate(with_extras(GOOGLE))))
        for head_text, rule_line, expected in cases:
            with self.subTest(header=head_text[-30:]):
                self.write(head_text + SPLIT + body.replace(line, rule_line, 1) + block)
                result = self.run_tool()
                self.assertEqual(result.returncode, 0, result.stdout)
                self.assertEqual(self.text(), expected)
                self.assertEqual(self.run_tool("--check").returncode, 0)
        # 只删文件体里的那一行、文件头还留着：算被删除的规则，停下。
        self.assert_stops(header + SPLIT + body.replace(line, "", 1) + block,
                          "1 条规则在上次生成后被删除或改动")
        # 文件头删掉之后文件体又被改过（这里多了一行注释）：那一行分不清是谁写的，按手工规则处理。
        stale = header.replace("x-flclash-extra-rules:\n" + line, "") + SPLIT + body.replace(
            "  - " + FINAL, "  # 备注\n  - " + FINAL, 1) + block
        result = self.assert_stops(stale, "1 条工具无法复现的规则")
        self.assertIn("'" + BANK + "'", result.stdout)
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), plain)

    def test_stops_for_edited_marker_block(self):
        generated = self.generate(with_extras(BANK))
        script = re.search(r"(?m)^  script: ([0-9a-f]{16})$", generated)
        self.assertIsNotNone(script)
        # 标记记录的是附加规则和指纹，工具靠它判断文件体有没有被手改：夹了注释、多了键或换了写法都不采信。
        edited = [re.sub(r"(?m)^(  body: [0-9a-f]{16})$", r"\1 # 备注", generated),  # body 行尾加注释
                  generated.replace("  script:", "  # 备注\n  script:", 1),  # 标记块里加注释
                  generated.replace(script.group(), script.group() + "\n  note: x", 1),  # 多出一个键
                  generated.replace("__flclashMerge:\n  extra-rules:\n    - ",
                                    "__flclashMerge:\n  extra-rules:\n  - ", 1)]  # 换了缩进
        for text in edited:
            with self.subTest(lines=len(text.split("\n"))):
                self.assertEqual(yaml.safe_load(text)["rules"], yaml.safe_load(generated)["rules"])
                self.assert_stops(text, "__flclashMerge 标记被改动过", "--check")
                self.assert_stops(text, "__flclashMerge 标记被改动过")
                result = self.run_tool("--force")
                self.assertEqual(result.returncode, 0, result.stdout)
                self.assertEqual(self.text(), generated)
        # 把一条规则写进标记的 extra-rules、同时写进文件体，文件头却没有要求：标记和文件体都对不上上次落盘的样子，
        # 这一行按手工规则处理，不能悄悄删掉。
        plain = self.generate()
        forged = "DOMAIN-SUFFIX,example.org,DIRECT"
        forged_text = plain.replace("  extra-rules: []\n", "  extra-rules:\n    - " + forged + "\n", 1).replace(
            "  - " + FINAL, "  - " + forged + "\n  - " + FINAL, 1)
        result = self.assert_stops(forged_text, "1 条工具无法复现的规则")
        self.assertIn("'" + forged + "'", result.stdout)
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), plain)

    def test_stops_for_comments_added_to_the_sources_section(self):
        generated = self.generate()
        # 来源段只保留地址所在行：生成之后又在里面加的整行注释和空行会丢掉，先停下并指出行号。
        for text, note in ((generated.replace("  gw1:\n", "  # 主线路\n  gw1:\n", 1), "# 主线路"),
                           (generated.replace("  gw2:\n", "\n  gw2:\n", 1), "\n  gw2:"),
                           (generated.replace("\nproxy-groups:\n", "\n# 说明\nproxy-groups:\n", 1), "# 说明")):
            line = text[:text.index(note)].count("\n") + 1
            self.assert_stops(text, f"来源段的第 {line} 行", "--check")
            self.assert_stops(text, "重新生成不会保留它们")
            result = self.run_tool("--force")
            self.assertEqual(result.returncode, 0, result.stdout)
            self.assertEqual(self.text(), generated)
        # 还没有生成过的基座由使用者手写，来源段的注释和空行照常被整理掉。
        base = BASE.replace("  gw2:\n", "  # 备用\n  gw2:\n", 1).replace("  nano:\n", "\n  nano:\n", 1)
        self.assertEqual(self.generate(base), generated)
        # 地址所在行的行尾注释和 proxy-providers: 行的行尾注释保留，不算。
        self.assertEqual(self.run_tool("--check").returncode, 0)

    def test_line_numbers_follow_the_file(self):
        generated = self.generate()
        # 来源段里的一行 flow 写法落盘时展开成两行：报行号要按文件里现在的行数算。
        block = "    override:\n      additional-prefix: '[nano] '\n"
        self.assertEqual(generated.count(block), 1)
        shorter = generated.replace(block, "    override: {additional-prefix: '[nano] '}\n", 1)
        self.assertEqual(len(shorter.split("\n")), len(generated.split("\n")) - 1)
        noted = shorter.replace("\nrules:\n", "\nrules:\n  # 我的备注\n", 1)
        line = noted[:noted.index("# 我的备注")].count("\n") + 1
        self.assert_stops(noted, f"第 {line} 行与生成结果不同", "--check")
        result = self.assert_stops(noted, f"第 {line} 行与生成结果不同")
        self.assertNotIn(f"第 {line + 1} 行", result.stdout)
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), generated)

    def test_rules_that_are_not_a_list_need_force(self):
        generated = self.generate()
        broken = re.sub(r"(?m)^rules:\n(?:  - .*\n)+", "rules: none\n", generated, count=1)
        self.assertNotIn(SCRIPT_RULE, broken)
        self.assert_stops(broken, "rules 不是规则列表")
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), generated)

    def test_source_and_policy_changes_do_not_need_force(self):
        generated = self.generate()
        # 来源段由使用者维护：换一个订阅地址不需要 --force。
        rotated = generated.replace("https://three.example.com/feed\n", "https://five.example.com/feed\n")
        self.assertNotEqual(rotated, generated)
        self.generate(rotated)
        self.assertIn("    url: https://five.example.com/feed", self.url_lines())
        # 换来源：把 nano 换成 nanob，策略、缓存路径和节点前缀都要跟着改。分组随之变化，不算手工改分组。
        replaced = (self.text().replace("  nano:\n", "  nanob:\n")
                    .replace("bulk-default: nano\n", "bulk-default: nanob\n")
                    .replace("bulk-manual: [nano]\n", "bulk-manual: [nanob]\n")
                    .replace("providers/nano.yaml", "providers/nanob.yaml")
                    .replace("'[nano] '", "'[nanob] '")
                    .replace("https://five.example.com/feed", "https://four.example.com/feed"))
        self.write(replaced)
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(list(self.data()["proxy-providers"]), ["gw1", "gw2", "nanob"])
        self.assertIn("    url: https://four.example.com/feed", self.url_lines())
        self.assertIn("大流量-nanob", [group["name"] for group in self.data()["proxy-groups"]])
        # 策略写在文件头：调整优先级同样会改变分组内容。
        groups = yaml.safe_load(self.text())["proxy-groups"]
        self.write(self.text().replace("  ai-priority: [gw1, gw2]\n", "  ai-priority: [gw2, gw1]\n", 1))
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertNotEqual(yaml.safe_load(self.text())["proxy-groups"], groups)
        self.assertEqual(self.run_tool("--check").returncode, 0)

    def test_bulk_auto_fallback_toggle_and_github_extra_target(self):
        generated = self.generate()
        # 开启 bulk-auto-fallback 且列出多个大流量来源：无须 --force 平滑重建，生成 GitHub 与大流量自动回退。
        enabled = (generated
                   .replace("  bulk-manual: [nano]\n", "  bulk-manual: [nano, gw1, gw2]\n", 1)
                   .replace("  bulk-auto-fallback: false\n", "  bulk-auto-fallback: true\n", 1))
        self.write(enabled)
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        data = self.data()
        self.assertEqual([g["name"] for g in data["proxy-groups"]][:5],
                         ["Ai+", "学术访问", "大流量", "漏网之鱼", "GitHub"])
        self.assertIn("大流量自动回退", [g["name"] for g in data["proxy-groups"]])
        self.assertIn("DOMAIN-SUFFIX,github.com,GitHub", data["rules"])
        self.assertIn("DOMAIN-SUFFIX,huggingface.co,大流量", data["rules"])
        self.assertEqual(self.run_tool("--check").returncode, 0)

        # 开启时允许个人附加规则指向 GitHub。
        with_gh = add_extras(self.text(), "DOMAIN-SUFFIX,npmjs.org,GitHub")
        self.write(with_gh)
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(self.data()["rules"][-2:], ["DOMAIN-SUFFIX,npmjs.org,GitHub", FINAL])

        # 关回 bulk-auto-fallback: false 但仍保留指向 GitHub 的附加规则：拒绝且不改文件，--force 也不绕过。
        turned_off = self.text().replace("  bulk-auto-fallback: true\n", "  bulk-auto-fallback: false\n", 1)
        self.assert_stops(turned_off, "未在当前策略下生成")
        self.assert_stops(turned_off, "未在当前策略下生成", "--force")

        # 基座未开启时写指向 GitHub 的附加规则：同样拒绝。
        self.assert_stops(with_extras("DOMAIN-SUFFIX,npmjs.org,GitHub"), "未在当前策略下生成")

        # 开启但大流量只有单个来源：多订阅校验拒绝。
        single_bulk = BASE.replace("  bulk-auto-fallback: false\n", "  bulk-auto-fallback: true\n", 1)
        self.assert_stops(single_bulk, "没有通过多订阅校验")

    def test_script_change_and_manual_edits(self):
        generated = self.generate()
        before = self.data()["proxy-groups"]
        # 脚本变了，文件体没人动过：直接重新生成，不要求确认。这里只改测速地址，规则集没有变化。
        script = self.root / "dist" / "override.js"
        source = script.read_bytes()
        old, new = b'"https://www.gstatic.com/generate_204"', b'"https://www.gstatic.com/generate_204_test"'
        self.assertEqual(source.count(old), 1)
        script.write_bytes(source.replace(old, new))
        self.write(generated)
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stdout)
        regenerated = self.text()
        self.assertNotEqual(regenerated, generated)
        self.assertNotEqual(self.data()["proxy-groups"], before)
        self.assertEqual(self.data()["rules"], yaml.safe_load(generated)["rules"])
        # 脚本变了，同时文件体有手工改动：分不清差异来自哪里，须确认后才会覆盖。
        self.assert_stops(add_group(generated), "分组和规则也有手工改动")
        self.write(add_group(generated))
        result = self.run_tool("--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.text(), regenerated)
        # 新的指纹已记录：脚本不再变化时，手改分组又会被拦下。
        self.assert_stops(add_group(regenerated), "1 个分组与上次生成的不一致")
        # 手工加的规则无论脚本变没变都要拦下。
        manual = regenerated.replace("  - " + FINAL, "  - DOMAIN-SUFFIX,example.org,DIRECT\n  - " + FINAL)
        self.assert_stops(manual, "1 条工具无法复现的规则")

    def test_check_reports_stale_file_without_writing(self):
        self.generate()
        stale = self.write(with_extras(BANK))
        result = self.run_tool("--check")
        self.assertEqual(result.returncode, 1)
        self.assertIn("需要重新生成", result.stdout)
        self.assertEqual(self.target.read_bytes(), stale)
        self.assertEqual(self.run_tool().returncode, 0)
        self.assertEqual(self.run_tool("--check").returncode, 0)

    def test_normalizes_bom_and_line_endings(self):
        for ending in (b"\r\n", b"\r"):
            with self.subTest(ending=ending):
                self.target.write_bytes(b"\xef\xbb\xbf" + BASE.encode("utf8").replace(b"\n", ending))
                result = self.run_tool()
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                generated = self.target.read_bytes()
                self.assertFalse(generated.startswith(b"\xef\xbb\xbf"))
                self.assertNotIn(b"\r", generated)
                self.assertEqual(self.url_lines(), URL_LINES)
        # 生成结果被另存为带 BOM 的 CRLF 后不再是最新的：--check 能发现，重新生成会写回 LF。
        self.target.write_bytes(b"\xef\xbb\xbf" + generated.replace(b"\n", b"\r\n"))
        result = self.run_tool("--check")
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn("需要重新生成", result.stdout)
        self.assertEqual(self.run_tool().returncode, 0)
        self.assertEqual(self.target.read_bytes(), generated)

    def test_keeps_url_lines_as_written(self):
        base = BASE.replace(ONE, '    url: "https://one.example.com/feed"   # 主线路\n').replace(
            "  gw2:\n", '  "gw2":\n').replace(
            TWO, "    url: 'https://two.example.com/feed'\n").replace(
            "    url: https://three.example.com/feed\n", "    url: https://three.example.com/feed#tag\n")
        self.generate(base)
        self.assertEqual(self.url_lines(), [
            '    url: "https://one.example.com/feed"   # 主线路',
            "    url: 'https://two.example.com/feed'",
            "    url: https://three.example.com/feed#tag",
        ])
        self.assertEqual(list(self.data()["proxy-providers"]), ["gw1", "gw2", "nano"])
        self.assertEqual(self.data()["proxy-providers"]["nano"]["url"], "https://three.example.com/feed#tag")

        folded = BASE.replace(ONE, "    url: >\n      https://one.example.com/feed\n")
        flow = BASE.replace("  gw2:\n    type: http\n" + TWO + "    interval: 86400\n",
                            '  gw2: {type: http, url: "https://two.example.com/feed", interval: 86400}\n')
        self.assertNotEqual(flow, BASE)
        self.assert_stops(folded, "来源 gw1 的 url 须单独写成一行")
        self.assert_stops(flow, "来源 gw2 的 url 须单独写成一行")
        self.assert_stops(BASE.replace(TWO, ""), "来源 gw2 须有且只有一个 url")

    def test_rejects_duplicate_yaml_keys(self):
        # YAML 默认让后一个键覆盖前一个，会悄悄丢掉使用者写的内容。
        for text, message in [
            (BASE.replace("mode: rule\n", "mode: rule\nmode: global\n"), "的键 'mode' 重复"),
            (BASE.replace(ONE, ONE + "    url: https://four.example.com/feed\n"), "的键 'url' 重复"),
            (BASE.replace("  gw2:\n", "  gw2:\n    type: http\n  gw2:\n"), "的键 'gw2' 重复"),
            (in_header("x-flclash-extra-rules:\n  - DOMAIN,a.com,DIRECT\nx-flclash-extra-rules:\n"
                       "  - DOMAIN,b.com,DIRECT\n"), "的键 'x-flclash-extra-rules' 重复"),
        ]:
            with self.subTest(message=message):
                self.assert_stops(text, message)
        self.assert_stops(BASE.replace("  bulk-auto-fallback: false\n", "  bulk-auto-fallback: [false\n"),
                          "YAML 无法解析")
        self.assert_stops(in_header("x-note: 2026-12-14\n"), "未加引号的日期")

    def test_tolerates_comments_around_the_split_line(self):
        base = in_header("# 占位样例 https://placeholder-1.example.com/feed 不能用作来源\n").replace(
            SPLIT, "proxy-providers:   # 来源\n")
        self.generate(base)
        self.assertIn("proxy-providers:   # 来源\n", self.text())
        self.assertIn("# 占位样例 https://placeholder-1.example.com/feed 不能用作来源\n", self.text())
        self.assertEqual(self.run_tool("--check").returncode, 0)

    def test_rejects_incomplete_base(self):
        for text, message in [
            (BASE.replace(ONE, ""), "来源 gw1 须有且只有一个 url"),
            (BASE.replace(ONE, "    url: https://placeholder-1.example.com/feed\n"), "占位地址"),
            (BASE.replace("  bulk-auto-fallback: false\n", ""), "多订阅校验"),
            (in_header("rule-providers: {}\n"), "只能写在 proxy-providers: 之后：rule-providers"),
            (BASE.replace("proxy-groups: []\n", "dns: {}\nproxy-groups: []\n"),
             "只能写在 proxy-providers: 之前：dns"),
            (BASE + "x-flclash-extra-rules: []\n", "只能写在 proxy-providers: 之前：x-flclash-extra-rules"),
        ]:
            with self.subTest(message=message):
                self.assert_stops(text, message)


class RefreshMergeUnitTests(unittest.TestCase):
    """不启动子进程，直接检查工具里的判断函数。"""

    def test_parse_normalizes_and_validates(self):
        parse = tool.parse
        net = ipaddress.ip_network("203.0.113.0/24")
        self.assertEqual(parse("DOMAIN-SUFFIX,Example.COM,DIRECT"),
                         ("DOMAIN-SUFFIX", "example.com", "DIRECT", False, None))
        self.assertEqual(parse("DOMAIN-KEYWORD,Ads,DIRECT"), ("DOMAIN-KEYWORD", "ads", "DIRECT", False, None))
        self.assertEqual(parse("IP-CIDR,203.0.113.9/24,DIRECT,no-resolve"), ("IP-CIDR", net, "DIRECT", True, net))
        # 工具不解析的类型一律按无法识别处理，不参与遮蔽判断。
        for rule in ("IP-CIDR,203.0.113.0,DIRECT", "IP-CIDR6,203.0.113.0/24,DIRECT",
                     "DOMAIN-SUFFIX,a.com,DIRECT,no-resolve", "GEOIP,CN,DIRECT", "MATCH,漏网之鱼",
                     "DOMAIN,a.com", "", None, ["DOMAIN,a.com,DIRECT"]):
            with self.subTest(rule=rule):
                self.assertIsNone(parse(rule))
        # 域名可以只有一段，也可以带下划线开头的段；国际化域名写成 Punycode。
        for value in ("google", "localhost", "_dmarc.example.com", "xn--fiqs8s.example", "a-b.c_d.example.com"):
            self.assertEqual(parse("DOMAIN-SUFFIX," + value + ",DIRECT")[1], value, value)
        # 连续的点、首尾的连字符、非 ASCII 字符和不可见字符都匹配不到真实主机名，一律拒绝。
        # ｇ 是全角 g，о 是西里尔字母 o，​ 是零宽空格，­ 是软连字符。
        for value in ("a..b.com", ".a.com", "a.com.", "-bad.com", "bad-.com", "a.-b.com", "ｇoogle.com",
                      "gоogle.com", "google​.com", "google.com­", "a b.com"):
            with self.subTest(value=value):
                self.assertIsNone(parse("DOMAIN-SUFFIX," + value + ",DIRECT"))
                self.assertIsNone(parse("DOMAIN," + value + ",DIRECT"))
        for value in ("google​", "goog\tle", "goog le", "谷", ""):
            with self.subTest(value=value):
                self.assertIsNone(parse("DOMAIN-KEYWORD," + value + ",DIRECT"))
        self.assertEqual(parse("DOMAIN-KEYWORD,ad-1_x,DIRECT")[1], "ad-1_x")

    def test_covers_follows_first_match(self):
        parse = tool.parse
        self.assertTrue(tool.covers(parse("DOMAIN-SUFFIX,google.com,Ai+"), parse("DOMAIN,WWW.Google.COM,REJECT")))
        self.assertTrue(tool.covers(parse("DOMAIN,google.com,Ai+"), parse("DOMAIN,google.com,REJECT")))
        self.assertTrue(tool.covers(parse("DOMAIN-KEYWORD,google,DIRECT"), parse("DOMAIN-SUFFIX,Google.com,Ai+")))
        self.assertFalse(tool.covers(parse("DOMAIN,google.com,Ai+"), parse("DOMAIN-SUFFIX,google.com,REJECT")))
        self.assertFalse(tool.covers(parse("DOMAIN-KEYWORD,google.com,DIRECT"), parse("DOMAIN,xgooglecom,REJECT")))
        # 前一条带 no-resolve 时，遇到域名请求不解析，后一条不带 no-resolve 仍会生效。
        wide = parse("IP-CIDR,10.0.0.0/8,DIRECT,no-resolve")
        self.assertTrue(tool.covers(wide, parse("IP-CIDR,10.1.2.0/24,REJECT,no-resolve")))
        self.assertFalse(tool.covers(wide, parse("IP-CIDR,10.1.2.0/24,REJECT")))
        self.assertTrue(tool.covers(parse("IP-CIDR,10.0.0.0/8,DIRECT"), parse("IP-CIDR,10.1.2.0/24,REJECT,no-resolve")))
        self.assertFalse(tool.covers(parse("IP-CIDR,10.1.2.0/24,DIRECT"), parse("IP-CIDR,10.0.0.0/8,REJECT")))
        self.assertFalse(tool.covers(parse("IP-CIDR,10.0.0.0/8,DIRECT"), parse("IP-CIDR6,::/0,REJECT")))
        self.assertFalse(tool.covers(parse("IP-CIDR,10.0.0.0/8,DIRECT"), parse("DOMAIN,google.com,REJECT")))
        self.assertFalse(tool.covers(None, parse("DOMAIN,google.com,REJECT")))
        self.assertFalse(tool.covers(parse("GEOIP,CN,DIRECT"), parse("IP-CIDR,1.2.3.4/32,DIRECT")))

    def test_redact_keeps_rule_text(self):
        self.assertEqual(tool.redact("见 https://example.com/a?b=c 结束"), "见 <已隐去> 结束")
        self.assertEqual(tool.redact("地址后带了 ?token=abc 也要隐去"), "地址后带了 <已隐去> 也要隐去")
        long_key = "token=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
        self.assertNotIn(long_key[6:], tool.redact(long_key))
        self.assertIn("<已隐去>", tool.redact(long_key))
        for plain in ("DOMAIN-SUFFIX,example.com,Ai+", "x-flclash-extra-rules", "IP-CIDR,10.1.2.0/24,REJECT",
                      "IP-CIDR6,2001:db8::/32,大流量", "来源 gw1 的 url 须单独写成一行：url: 地址",
                      "DOMAIN-SUFFIX,sea-ad-single-cell-profiling.s3.amazonaws.com,DIRECT,no-resolve",
                      "来源 s3-ap-northeast-1 的地址行", "DOMAIN-SUFFIX,x-flclash-extra-rules,DIRECT"):
            with self.subTest(plain=plain):
                self.assertEqual(tool.redact(plain), plain)
        # 其他协议的地址、账号、不带协议头的订阅路径、UUID 和很长的字母数字串同样隐去。
        leak = ("node.example", "account", "YWVzLTEyOC", "abc123def456", "12345678901234567890123456789012",
                "abcdefghijklmnopqrstuvwx", "6ba7b8109dad", "sub.example")
        for text in (TROJAN, SS,
                     "DOMAIN,foo,token=abc123def456", "DOMAIN,foo,key=abc123def456,Nope",
                     "DOMAIN,12345678901234567890123456789012,Nope", "DOMAIN,abcdefghijklmnopqrstuvwx,Nope",
                     "sub.example.net/api/v1/client/subscribe", "airport.example.io/s/AbCdEf123456",
                     "DOMAIN,6ba7b810-9dad-11d1-80b4-00c04fd430c8,DIRECT", "account@203.0.113.5:443",
                     # IP 加端口加路径，以及用连字符或下划线分段的长令牌
                     "DOMAIN,203.0.113.10:8443/sub/abc123,Nope", "DOMAIN,ghp_123456_abcdef_789012_ghijkl,Nope",
                     "DOMAIN,ab12-cd34-ef56-gh78-ij90,Nope"):
            with self.subTest(text=text[:14]):
                redacted = tool.redact(text)
                self.assertIn("<已隐去>", redacted)
                for part in leak + ("8443/sub/abc123", "ghijkl", "gh78"):
                    self.assertNotIn(part, redacted)

    def test_show_echoes_only_rule_shaped_text(self):
        self.assertEqual(tool.show("DOMAIN-SUFFIX,example.com,Nope"), "'DOMAIN-SUFFIX,example.com,Nope'")
        self.assertEqual(tool.show("MATCH,漏网之鱼"), "'MATCH,漏网之鱼'")
        self.assertEqual(tool.show("IP-CIDR,203.0.113.10:8443/sub/abc123,DIRECT"),
                         "'IP-CIDR,203.0.113.10:8443/sub/abc123,DIRECT'")  # 回显由调用方再隐去
        for pasted in (TROJAN, "sub.example.net/api/v1/client/subscribe",
                       "DOMAIN,example.com,DIRECT extra", ["a", "b"], 12,
                       # 规则形状的文本带 = ? @ 之类的字符，多半是地址或口令
                       "DOMAIN,foo,code=mySecretValue99", "DOMAIN,foo,a?b=c,Nope", "DOMAIN,admin:user@host.example,Nope"):
            with self.subTest(pasted=pasted):
                self.assertNotIn("example", tool.show(pasted))
                self.assertNotIn("Secret", tool.show(pasted))
        self.assertIn("12 个字符", tool.show("a" * 12))

    def test_regular_marker_block(self):
        digest = tool.text_digest("x")
        core = "proxy-groups: []\nrules: []\n"
        block = "__flclashMerge:\n  extra-rules:\n    - DOMAIN,a.com,DIRECT\n  script: " + digest + "\n"
        tail = "  body: " + digest + "\n"
        self.assertTrue(tool.regular(*tool.split_marker(core + block + tail)))
        # 旧版标记没有 script 一行，同样是工具写的。
        self.assertTrue(tool.regular(*tool.split_marker(
            core + "__flclashMerge:\n  extra-rules: []\n" + tail)))
        # 全由数字组成的指纹读进来是整数，重新生成写不回原样：逐行核对仍然认它。
        self.assertTrue(tool.regular(*tool.split_marker(
            core + block.replace(digest, "0" * 16) + tail)))
        for text in (core + block + "  body: " + digest + " # 备注\n",
                     core + block.replace("  script:", "  # 备注\n  script:") + tail,
                     core + block.replace("    - DOMAIN", "  - DOMAIN") + tail,
                     core + block + "  note: x\n" + tail,
                     core + "__flclashMerge:\n  extra-rules: !!str []\n  script: " + digest + "\n" + tail,
                     core + "__flclashMerge: # 备注\n  extra-rules: []\n" + tail):
            with self.subTest(text=text[-46:]):
                self.assertFalse(tool.regular(*tool.split_marker(text)))
        self.assertFalse(tool.regular(None, None))

    def test_sources_noise_lists_added_lines(self):
        lines = ["# 文件头", "proxy-providers:", "  a:", "    url: x", "  # 备注", "", "  b:", "    url: y",
                 "# 说明", "proxy-groups: []"]
        # proxy-providers: 在第 2 行（从 0 起是 1），分组规则段从第 10 行开始；地址在第 4、8 行。
        self.assertEqual(tool.sources_noise(lines, 1, 10, {"a": 3, "b": 7}), [5, 6, 9])
        clean = [line for number, line in enumerate(lines) if number not in (4, 5, 8)]
        self.assertEqual(tool.sources_noise(clean, 1, 7, {"a": 3, "b": 5}), [])

    def test_loader_rejects_duplicate_keys_and_accepts_merge_keys(self):
        self.assertEqual(tool.load("a: 1\nb:\n  - x\n"), {"a": 1, "b": ["x"]})
        with self.assertRaisesRegex(tool.MergeError, "第 2 行的键 'a' 重复"):
            tool.load("a: 1\na: 2\n")
        merged = "base: &base {x: 1, y: 2}\nitem:\n  <<: *base\n  y: 3\n"
        self.assertEqual(tool.load(merged), {"base": {"x": 1, "y": 2}, "item": {"x": 1, "y": 3}})
        # 合并多个锚点写成 <<: [*a, *b]；同一个映射里写两次 << 会让后一个覆盖前一个。
        self.assertEqual(tool.load("a: &a {x: 1}\nb: &b {y: 2}\nm:\n  <<: [*a, *b]\n"),
                         {"a": {"x": 1}, "b": {"y": 2}, "m": {"x": 1, "y": 2}})
        with self.assertRaisesRegex(tool.MergeError, "第 5 行所在的映射有 2 个 << 合并键"):
            tool.load("a: &a {k1: 1}\nb: &b {k1: 2}\nm:\n  <<: *a\n  <<: *b\n")
        # 1 与 true 写法不同，读进来却是同一个键，后者照样会覆盖前者。
        with self.assertRaisesRegex(tool.MergeError, "的键 True 与第 2 行的键 1 读进来是同一个键"):
            tool.load("x-mix:\n  1: a\n  true: b\n")
        with self.assertRaisesRegex(tool.MergeError, "的键 'a' 重复"):
            tool.load("x: {a: 1, a: 2}\n")  # 同一行里的重复键
        with self.assertRaisesRegex(tool.MergeError, "第 2 行的键不是一个简单的值"):
            tool.load("x-bad:\n  ? [a, b]\n  : 1\n")
        with self.assertRaises(tool.MergeError):
            tool.load("a: [unclosed\n")

    def test_body_digest_leaves_out_the_sources_section(self):
        body = "proxy-providers:\n  a:\n    url: x\n  # 备注\n\nproxy-groups: []\nrules: []\n"
        sources, core = tool.split_core(body)
        self.assertEqual(sources, "proxy-providers:\n  a:\n    url: x\n  # 备注\n")
        self.assertEqual(sources + "\n" + core, body)
        self.assertEqual(core, "proxy-groups: []\nrules: []\n")
        self.assertEqual(tool.split_core("proxy-providers: {}\n"), ("proxy-providers: {}\n", ""))
        core = "proxy-groups: []\n__flclashMerge:\n  extra-rules: []\n"
        head, blank = tool.split_marker(core + "  body: ''\n")
        self.assertEqual((head, blank), (core, "''"))
        digest = tool.text_digest(core)
        self.assertEqual(tool.split_marker(core + "  body: " + digest + "\n"), (core, digest))
        self.assertNotEqual(tool.text_digest(core.replace("[]", "[x]", 1)), digest)
        # 末尾多出来的空行和空白不算改动，末尾有没有换行都一样。
        for tail in ("", "\n\n", " \n\t\n"):
            self.assertEqual(tool.split_marker(core + "  body: " + digest + tail), (core, digest))
        # 没有这一行，或这一行后面还有别的内容时都不采信。
        self.assertEqual(tool.split_marker(core), (None, None))
        self.assertEqual(tool.split_marker(core + "  body: " + digest + "\n# 还有内容\n"), (None, None))
        self.assertEqual(tool.split_marker(""), (None, None))
        self.assertEqual(tool.split_marker("  body: " + digest + "\n"), (None, None))

    def test_render_explains_node_and_header_problems(self):
        with mock.patch.object(tool.subprocess, "run", side_effect=OSError("node")):
            with self.assertRaisesRegex(tool.MergeError, "无法启动 Node.js"):
                tool.render({})
        with mock.patch.object(tool.subprocess, "run", side_effect=TypeError("date")):
            with self.assertRaisesRegex(tool.MergeError, "未加引号的日期"):
                tool.render({})
        with mock.patch.object(tool.subprocess, "run", return_value=mock.Mock(returncode=1)):
            with self.assertRaisesRegex(tool.MergeError, "覆写脚本没有正常运行"):
                tool.render({})
        rejected = mock.Mock(returncode=0, stdout=json.dumps(
            {"__flclashRules": {"applied": False}, "rules": ["MATCH,REJECT"]}).encode("utf8"))
        with mock.patch.object(tool.subprocess, "run", return_value=rejected):
            with self.assertRaisesRegex(tool.MergeError, "多订阅校验"):
                tool.render({})


if __name__ == "__main__":
    unittest.main()
