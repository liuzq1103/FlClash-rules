import contextlib
import http.client
import http.server
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import unittest
from urllib.parse import quote

import yaml


ROOT = Path(__file__).resolve().parents[1]
KERNEL = os.environ.get("MIHOMO_BIN") or shutil.which("mihomo")
LOOPBACK = "127.0.0.1"


class Probe(http.server.BaseHTTPRequestHandler):
    def do_CONNECT(self):
        if self.path != f"{LOOPBACK}:1":
            self.send_error(403)
            return
        self.connection.settimeout(2)
        self.send_response(200)
        self.end_headers()
        self.handle_one_request()
        self.close_connection = True

    def do_HEAD(self):
        status = 204 if self.path.endswith("/bulk") else 200
        healthy = self.server.healthy
        self.send_response(status if healthy else 503)
        self.end_headers()
        if not healthy and status == 204:
            self.server.bulk_failed.set()

    def log_message(self, *args):
        pass


def fixture(single=False):
    source = """
      const vm = require('node:vm');
      const src = require('node:fs').readFileSync('dist/override.js','utf8');
      const main = vm.runInNewContext(src + '\\nmain');
      const single = process.argv[1] === 'single';
      console.log(JSON.stringify(main({
        ...(single ? {} : {'x-flclash-multisub': true}),
        'proxy-providers': {gw:{type:'file',path:'./gw.yaml'},nano:{type:'file',path:'./nano.yaml'}},
        'proxy-groups': [], rules:[single ? 'MATCH,DIRECT' : 'MATCH,REJECT']
      })));
    """
    flavor = "single" if single else "multi"
    config = json.loads(subprocess.check_output(["node", "-e", source, flavor], cwd=ROOT))
    if config["__flclashRules"]["mode"] != ("provider" if single else "multi-provider"):
        raise AssertionError("fixture rejected")
    return config


@unittest.skipUnless(KERNEL, "set MIHOMO_BIN to test the local kernel")
class KernelTests(unittest.TestCase):
    def setUp(self):
        self.stack = contextlib.ExitStack()
        self.addCleanup(self.stack.close)
        self.home = Path(self.stack.enter_context(tempfile.TemporaryDirectory()))
        self.config = fixture()
        self.command = [KERNEL, "-d", str(self.home), "-f", str(self.home / "config.yaml")]

    def write(self, name, value):
        (self.home / name).write_text(yaml.safe_dump(value, allow_unicode=True), encoding="utf8")

    def provider(self, key, port, american=True, info_only=False):
        names = ["fixture US traffic 555"]
        if not info_only:
            names.append("fixture JP")
        if american:
            names.append("fixture US 01")
        self.write(key + ".yaml", {"proxies": [
            {"name": name, "type": "http", "server": LOOPBACK, "port": port}
            for name in names
        ]})

    def test_file_provider_parse(self):
        for key in ("gw", "nano"):
            self.provider(key, 1)
        self.write("config.yaml", self.config)
        subprocess.run(self.command + ["-t"], check=True, cwd=self.home, timeout=15)

    def test_unavailable_single_config_parses_with_and_without_ai_group(self):
        source = """
          const vm = require('node:vm');
          const src = require('node:fs').readFileSync('dist/override.js','utf8');
          const main = vm.runInNewContext(src + '\\nmain');
          const direct = {name:'Ai+',type:'select',proxies:['DIRECT'], 'include-all':true};
          const inputs = [{rules:['MATCH,DIRECT']}, {'proxy-groups':[direct], rules:['MATCH,Ai+']}];
          console.log(JSON.stringify(inputs.map(config => main(config))));
        """
        configs = json.loads(subprocess.check_output(["node", "-e", source], cwd=ROOT))
        for config in configs:
            self.assertEqual(config["__flclashRules"]["blockedRules"], 44)
            self.write("config.yaml", config)
            subprocess.run(self.command + ["-t"], check=True, cwd=self.home, timeout=15)

    def start(self, american, info_only=()):
        servers = {}
        for key in ("gw", "nano"):
            server = http.server.ThreadingHTTPServer((LOOPBACK, 0), Probe)
            server.healthy = True
            server.bulk_failed = threading.Event()
            self.stack.callback(server.server_close)
            threading.Thread(target=server.serve_forever, daemon=True).start()
            self.stack.callback(server.shutdown)
            servers[key] = server
            self.provider(key, server.server_port, key in american, key in info_only)
        with socket.socket() as listener:
            listener.bind((LOOPBACK, 0))
            self.controller = listener.getsockname()[1]
        self.config["external-controller"] = f"{LOOPBACK}:{self.controller}"
        self.config["log-level"] = "warning"
        checks = [src["health-check"] for src in self.config["proxy-providers"].values()
                  if "health-check" in src]
        checks.extend(group for group in self.config["proxy-groups"] if "url" in group)
        for check in checks:
            path = "bulk" if str(check["expected-status"]) == "204" else "ai"
            check.update(url=f"http://{LOOPBACK}:1/{path}", interval=1, timeout=500)
        self.write("config.yaml", self.config)
        self.process = subprocess.Popen(self.command, cwd=self.home, stdout=subprocess.DEVNULL,
                                        stderr=subprocess.STDOUT)
        self.stack.callback(self.process.wait, timeout=5)
        self.stack.callback(self.process.terminate)
        return servers

    def expect(self, name, field, expected):
        deadline = time.monotonic() + 15
        actual = None
        while time.monotonic() < deadline:
            self.assertIsNone(self.process.poll(), "kernel exited")
            connection = http.client.HTTPConnection(LOOPBACK, self.controller, timeout=1)
            try:
                connection.request("GET", "/proxies/" + quote(name, safe=""))
                response = connection.getresponse()
                if response.status == 200:
                    actual = json.loads(response.read()).get(field)
                    if actual == expected:
                        return
            except OSError:
                pass
            finally:
                connection.close()
            time.sleep(0.2)
        self.assertEqual(actual, expected, name)

    def test_both_sources_empty_after_filter(self):
        self.start(set())
        self.expect("大流量-nano", "all", ["[nano] fixture JP"])
        self.expect("美国自动回退", "all", ["REJECT"])
        self.expect("Ai测速备用", "all", ["REJECT"])

    def test_unmarked_provider_empty_us_pool_rejects_both_choices(self):
        self.config = fixture(single=True)
        self.start(set())
        for name in ("Ai稳定选择", "Ai测速备用"):
            self.expect(name, "all", ["REJECT"])
            self.expect(name, "now", "REJECT")
        self.expect("Ai+", "now", "Ai稳定选择")

    def test_first_source_empty_after_filter(self):
        self.start({"nano"})
        self.expect("美国·gw", "all", ["REJECT"])
        self.expect("美国自动回退", "now", "[nano] fixture US 01")

    def test_empty_bulk_source_stays_on_nano_and_rejects(self):
        self.start({"gw"}, info_only={"nano"})
        self.expect("美国自动回退", "now", "[gw] fixture US 01")
        self.expect("大流量-nano", "all", ["REJECT"])
        self.expect("大流量-nano", "now", "REJECT")
        self.expect("大流量", "now", "大流量-nano")

    def test_unhealthy_bulk_source_does_not_switch_to_gw(self):
        servers = self.start({"gw"})
        self.expect("大流量", "now", "大流量-nano")
        self.expect("大流量-gw", "all", ["[gw] fixture JP", "[gw] fixture US 01"])
        nano = servers["nano"]
        nano.healthy = False
        for attempt in range(2):
            nano.bulk_failed.clear()
            self.assertTrue(nano.bulk_failed.wait(10), f"missing bulk probe {attempt + 1}")
            self.expect("大流量", "now", "大流量-nano")
        self.expect("大流量-nano", "all", ["[nano] fixture JP"])

    def test_same_names_failover_and_recovery(self):
        servers = self.start({"gw", "nano"})
        self.expect("美国自动回退", "all", ["[gw] fixture US 01", "[nano] fixture US 01"])
        self.expect("美国自动回退", "now", "[gw] fixture US 01")
        servers["gw"].healthy = False
        self.expect("美国自动回退", "now", "[nano] fixture US 01")
        servers["gw"].healthy = True
        self.expect("美国自动回退", "now", "[gw] fixture US 01")
        self.expect("大流量", "now", "大流量-nano")
