import io
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

from tools import scan_secrets


class SecretScanTests(unittest.TestCase):
    def test_public_and_private_paths(self):
        for name in ("base.example.yaml", "examples/server-provider.example.yaml",
                     "rules/multisub.yaml", "rules/index.yml", "dist/server-policy.yaml",
                     ".github/workflows/validate.yml", "reports/NEON.md", "tools/refresh_merge.py",
                     "tests/test_refresh_merge.py", "reviews/refresh_merge.md", "docs/merge-notes.md",
                     "tools/merger.py"):
            self.assertFalse(scan_secrets.private_path(name), name)
        for name in ("base.yaml", "nested/BASE.yml", "providers/a.yaml", "Local/a.txt",
                     "FlClash/a", "Mihomo/a", "nested/profiles/a", "cache/a", "input/a",
                     "output/a", "订阅来源/a", "rules/demo.local.yaml", "rules/demo.local.yml",
                     "demo.db", "demo.db-wal", "demo.db-shm", "demo.db-journal",
                     "demo.json", "private.yaml", "rules/../private.yaml", "Merge.yaml",
                     "Merge.bak.yaml", "merge.redacted.yml", "nested/private/Merge.yaml", "merge.yml",
                     "demo.sqlite", "demo.sqlite-wal", "demo.sqlite3", "demo.sqlite3-shm", "nested/app.db",
                     "MERGE.yaml", "secrets.yml", "nested/secrets.json", "secrets.txt", "subscription.txt",
                     "nested/subscription.txt", "Merge.yaml.bak", "nested/Merge.bak.yaml", "Merge.yml.orig",
                     "Merge.yaml~"):
            self.assertTrue(scan_secrets.private_path(name), name)

    def test_private_history_or_index_stops_before_reading_contents(self):
        private = b"local/synthetic-canary.md\0"
        for index, history in [(private, b""), (b"", private)]:
            output = io.StringIO()
            with patch.object(scan_secrets, "git", side_effect=[index, history]) as git, \
                    patch.object(scan_secrets.Path, "read_bytes") as read, redirect_stdout(output):
                self.assertEqual(scan_secrets.main(), 1)
            self.assertEqual([call.args[0] for call in git.call_args_list], ["ls-files", "log"])
            read.assert_not_called()
            self.assertNotIn("canary", output.getvalue())
            self.assertIn("scan incomplete", output.getvalue())
