import json
import re
import subprocess
import unittest

import clash


def table(script, name):
    body = re.search(r"const " + name + r" = (\[.*?\]);", script, re.S)
    return json.loads(body[1])


def condition(rule):
    return rule.removesuffix(",no-resolve").rsplit(",", 1)[0]


class RuleRecordTest(unittest.TestCase):
    def test_candidate_delta_and_source_locations(self):
        baseline = subprocess.run(
            ["git", "show", "v1.1.1-pre-cleanup:dist/override.js"],
            cwd=clash.BASE_DIR, capture_output=True,
        )
        if baseline.returncode:
            self.skipTest("local pre-cleanup tag unavailable")
        script = clash.DEFAULT_SCRIPT_OUTPUT.read_text(encoding="utf8")
        old = table(baseline.stdout.decode(), "CUSTOM_RULES")
        self.assertEqual(table(script, "CUSTOM_RULES"), old)
        multi = table(script, "MULTI_RULES")
        original = {condition(rule): rule for rule in old}
        self.assertEqual([condition(rule) for rule in multi if condition(rule) in original],
                         list(original))
        log = (clash.BASE_DIR / "RULES-CHANGELOG.md").read_text(encoding="utf8")
        multi_log, single_log = log.split("## 2026-12-13 单订阅无可用来源")
        self.check_rows(multi_log, script, original, [rule for rule in multi if rule not in old])
        protected = table(script, "REJECT_WHEN_UNAVAILABLE")
        self.assertEqual(protected, ["Ai+", "学术搜索"])
        self.assertIn("const REJECT_WHEN_UNAVAILABLE =", script.splitlines()[298])
        self.assertIn("reject-when-unavailable:", clash.RULES_INDEX.read_text(encoding="utf8").splitlines()[0])
        affected = [rule for rule in old if rule.split(",")[2] in protected]
        self.assertEqual(len(affected), 44)
        self.check_rows(single_log, script, original, affected, unavailable=True)
        server = subprocess.check_output(
            ["git", "show", "v1.1.1-pre-cleanup:dist/server-policy.yaml"], cwd=clash.BASE_DIR,
        )
        self.assertEqual(server.decode().splitlines(),
                         clash.DEFAULT_SERVER_POLICY_OUTPUT.read_text(encoding="utf8").splitlines())

    def check_rows(self, log, script, original, expected, unavailable=False):
        entries = [line for line in log.splitlines() if line.startswith("| ")][1:]
        changed = []
        for row in entries:
            key, sources, position, before, after, reason = [
                item.strip() for item in row.split("|")[1:-1]
            ]
            rule = json.loads(script.splitlines()[int(position)-1].strip().rstrip(","))
            self.assertEqual(condition(rule), key)
            if unavailable:
                self.assertEqual(after, "REJECT")
                self.assertEqual(rule, original[key])
            else:
                self.assertEqual(rule.removesuffix(",no-resolve").rsplit(",", 1)[1], after)
            previous = original.get(key, "")
            self.assertEqual(previous.rsplit(",", 1)[-1] if previous else "新增", before)
            self.assertTrue(reason)
            for source in sources.split("、"):
                filename, line = source.split(":")
                self.assertRegex(filename, r"^rules/[a-z-]+\.yaml$")
                content = (clash.BASE_DIR / filename).read_text(encoding="utf8")
                self.assertIn(key, content.splitlines()[int(line)-1])
            changed.append(rule)
        self.assertEqual(changed, expected)
