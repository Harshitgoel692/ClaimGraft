import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adjudicator_service.clinical_ai import ClinicalAdjudicatorAI
from adjudicator_service.node_graft_bridge import NodeGraftBridge


class RenderLiveGuardTests(unittest.TestCase):
    def setUp(self):
        self.render_mode = patch.dict(os.environ, {"CLAIMGRAFT_RENDER_MODE": "live"})
        self.render_mode.start()
        self.node_call = patch.object(
            NodeGraftBridge,
            "call_node",
            side_effect=AssertionError("Render live guard made a Node call"),
        )
        self.node_call.start()

    def tearDown(self):
        self.node_call.stop()
        self.render_mode.stop()

    def test_rejects_non_seeded_claim_ids_before_calling_node(self):
        result = json.loads(ClinicalAdjudicatorAI.adjudicate_claim("CLM-9999"))

        self.assertFalse(result["ok"])
        self.assertIn("seeded demo claim IDs", result["error"])

    def test_rejects_batch_and_copilot_commands_before_side_effects(self):
        batch_result = json.loads(ClinicalAdjudicatorAI.adjudicate_all_pending())
        copilot_result = json.loads(ClinicalAdjudicatorAI.execute_copilot_command("reset"))

        self.assertFalse(batch_result["ok"])
        self.assertFalse(copilot_result["ok"])


if __name__ == "__main__":
    unittest.main()
