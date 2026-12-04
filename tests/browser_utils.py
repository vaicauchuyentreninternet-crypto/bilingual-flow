"""Chromium launcher shared by browser integration tests.

Use a locally installed Chromium when available, otherwise Playwright's
managed browser. Override BF_CHROMIUM_PATH to target a specific executable.
"""

import os
import shutil


def launch_chromium(playwright):
    binary = (
        os.environ.get("BF_CHROMIUM_PATH")
        or shutil.which("chromium")
        or shutil.which("chromium-browser")
        or shutil.which("google-chrome")
    )
    options = {"headless": True, "args": ["--no-sandbox"]}
    if binary:
        options["executable_path"] = binary
    return playwright.chromium.launch(**options)
