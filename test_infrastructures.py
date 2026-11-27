import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

import main


class InfrastructureApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.db_patch = patch.object(main, "DB_PATH", Path(self.temp_dir.name) / "infra.db")
        self.db_patch.start()
        main.initialize_db()
        self.client = TestClient(main.app)
        self.site_checks = {check: True for check in main.SEMAK_CHECKS}
        self.commissioning_checks = {check: False for check in main.UJI_CHECKS}

    def tearDown(self):
        self.db_patch.stop()
        self.temp_dir.cleanup()

    def create_payload(self):
        return {
            "name": "USJ 7 Cooling Shelter",
            "stop_id": "USJ7",
            "facility_type": "cooling_shelter",
            "latitude": 3.0547,
            "longitude": 101.5926,
            "site_assessment": self.site_checks.copy(),
        }

    def test_creation_requires_all_semak_checks_and_starts_in_commissioning(self):
        payload = self.create_payload()
        payload["site_assessment"]["safe_from_cranes"] = False
        response = self.client.post("/infrastructures", json=payload)
        self.assertEqual(response.status_code, 422)

        payload["site_assessment"] = self.site_checks.copy()
        response = self.client.post("/infrastructures", json=payload)
        self.assertEqual(response.status_code, 201)
        item = response.json()
        self.assertEqual(item["status"], "commissioning")
        self.assertEqual(len(item["commissioning_checks"]), 12)
        self.assertEqual(item["energy_collected_kwh"], None)

    def test_all_twelve_uji_checks_are_required_to_activate(self):
        created = self.client.post("/infrastructures", json=self.create_payload()).json()
        partial = self.commissioning_checks | {"air_speed": True}
        response = self.client.put(
            f"/infrastructures/{created['id']}/commissioning", json={"checks": partial}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "commissioning")

        all_passed = {check: True for check in main.UJI_CHECKS}
        response = self.client.put(
            f"/infrastructures/{created['id']}/commissioning", json={"checks": all_passed}
        )
        self.assertEqual(response.json()["status"], "active")
        self.assertEqual(self.client.get("/infrastructures").json()["items"][0]["id"], created["id"])

    def test_commissioning_rejects_missing_checks_and_unknown_infrastructure(self):
        created = self.client.post("/infrastructures", json=self.create_payload()).json()
        response = self.client.put(
            f"/infrastructures/{created['id']}/commissioning", json={"checks": {"air_speed": True}}
        )
        self.assertEqual(response.status_code, 422)
        response = self.client.put(
            "/infrastructures/missing/commissioning",
            json={"checks": self.commissioning_checks},
        )
        self.assertEqual(response.status_code, 404)

    def test_listing_infrastructure_includes_latest_sensor_and_solar_readings(self):
        created = self.client.post("/infrastructures", json=self.create_payload()).json()
        main.receive_telemetry(
            main.Reading(
                device_id="USJ7",
                timestamp=datetime.now(timezone.utc),
                temperature_c=29.2,
                humidity_pct=68,
                water_level_pct=75,
                power_w=14.5,
                cooler_on=True,
                crowd_level="Moderate",
                crowd_source="sensor",
            )
        )
        main.receive_solar_telemetry(
            main.SolarReading(
                device_id="USJ7",
                timestamp=datetime.now(timezone.utc),
                solar_voltage_v=18.4,
                solar_status="GENERATING ELECTRICITY",
            )
        )

        item = self.client.get("/infrastructures").json()["items"][0]
        self.assertEqual(item["id"], created["id"])
        self.assertEqual(item["telemetry"]["temperature_c"], 29.2)
        self.assertEqual(item["solar"]["solar_voltage_v"], 18.4)
        self.assertIsNone(item["energy_collected_kwh"])


if __name__ == "__main__":
    unittest.main()
