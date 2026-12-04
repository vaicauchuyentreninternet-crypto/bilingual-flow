"""Run reproducible Chromium fixture tests, never misreport as live-site verification."""

import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
cases = [
    "tests/context_page_smoke.py",
    "tests/live_compose_regression.py",
    "tests/high_mutation_regression.py",
]

for case in cases:
    print(f"RUN: {case}", flush=True)
    subprocess.run(
        [sys.executable, str(root / case)], cwd=str(root / "tests"), check=True
    )

print("PASS: all Chromium fixture tests (translation engine mocked).", flush=True)
