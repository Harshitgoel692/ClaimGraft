import sys
import unittest
from pathlib import Path

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / "adjudicator_service"),
)

from node_graft_bridge import _normalize_node_graft_host


class NodeGraftHostNormalizationTests(unittest.TestCase):
    def test_keeps_local_websocket_url_unchanged(self):
        self.assertEqual(
            _normalize_node_graft_host("ws://node-policy-core:80/ws"),
            "ws://node-policy-core:80/ws",
        )

    def test_adds_wss_and_websocket_path_to_bare_render_hostname(self):
        self.assertEqual(
            _normalize_node_graft_host("claimgraft-node.onrender.com"),
            "wss://claimgraft-node.onrender.com/ws",
        )

    def test_preserves_explicit_websocket_schemes(self):
        self.assertEqual(
            _normalize_node_graft_host("ws://localhost:80"),
            "ws://localhost:80/ws",
        )
        self.assertEqual(
            _normalize_node_graft_host("wss://node.example.com/ws"),
            "wss://node.example.com/ws",
        )

    def test_rejects_non_websocket_schemes(self):
        with self.assertRaises(ValueError):
            _normalize_node_graft_host("https://node.example.com")


if __name__ == "__main__":
    unittest.main()
