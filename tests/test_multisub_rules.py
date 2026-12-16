import copy
import unittest

import clash


class MultiRuleTests(unittest.TestCase):
    def setUp(self):
        self.sets = clash.load_rule_sets()
        self.delta = clash.load_yaml(clash.MULTI_RULES_PATH)

    def test_single_and_server_stay_separate(self):
        baseline = copy.deepcopy(self.sets)
        multi = clash.expand_multi_rules(self.sets, self.delta)
        self.assertEqual(self.sets, baseline)
        self.assertEqual(multi[-1], "MATCH,漏网之鱼")
        self.assertNotIn("DOMAIN,dl.google.com,大流量", clash._expand_custom_rules(self.sets))
        self.assertIn("DOMAIN-SUFFIX,github.com,Dev+",
                      clash._expand_custom_rules(self.sets, clash.ARTIFACT_SERVER))

    def test_missing_override_is_not_silent(self):
        self.delta["bulk"].append("DOMAIN,unused.invalid")
        with self.assertRaisesRegex(clash.ConfigError, "missing"):
            clash.expand_multi_rules(self.sets, self.delta)

    def test_cross_target_shadow_is_rejected(self):
        self.delta["exceptions"].insert(0, "DOMAIN-SUFFIX,google.com")
        with self.assertRaisesRegex(clash.ConfigError, "shadow"):
            clash.expand_multi_rules(self.sets, self.delta)

    def test_same_target_scholar_shadow_is_rejected(self):
        scholar = next(group for group in self.sets if group["name"] == "Custom-Scholar")
        self.sets.remove(scholar)
        self.sets.append(scholar)
        with self.assertRaisesRegex(clash.ConfigError, "shadow"):
            clash.expand_multi_rules(self.sets, self.delta)

    def test_bad_delta_is_rejected(self):
        for key, value in [
            ("exceptions", ["DOMAIN,unused.invalid,DIRECT"]),
            ("bulk", ["DOMAIN-SUFFIX,github.com"] * 2),
            ("github", []),
            ("github", ["DOMAIN-SUFFIX,github.com"] * 2),
            ("github", ["DOMAIN-SUFFIX,unused.invalid"]),
            ("private", ["IP-CIDR,127.0.0.0/8"]),
            ("unknown", []),
            ("final", "MATCH,DIRECT"),
        ]:
            with self.subTest(key=key), self.assertRaises(clash.ConfigError):
                clash.expand_multi_rules(self.sets, {**self.delta, key: value})
