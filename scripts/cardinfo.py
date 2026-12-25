"""Fetches the YGOPRODeck card dump, at most once per database version."""

import json
from pathlib import Path

import requests

API = "https://db.ygoprodeck.com/api/v7"
USER_AGENT = "card-data-sync/1.0"

ROOT = Path(__file__).resolve().parent.parent
RESOURCES = ROOT / "resources"
CACHE_PATH = RESOURCES / "cardinfo.json"


def make_session():
    session = requests.Session()
    session.headers["User-Agent"] = USER_AGENT
    return session


def load_cards(session, offline=False):
    """Returns every card. Downloads the dump only if the API has a newer version."""
    cached = None
    if CACHE_PATH.exists():
        cached = json.loads(CACHE_PATH.read_text(encoding="utf-8"))

    if offline:
        if cached is None:
            raise SystemExit(f"No cached dump at {CACHE_PATH}")
        return cached["data"]

    response = session.get(f"{API}/checkDBVer.php", timeout=30)
    response.raise_for_status()
    version = response.json()[0]["database_version"]

    if cached and cached["version"] == version:
        print(f"Database version {version} is already cached.")
        return cached["data"]

    print(f"Downloading database version {version}...")
    # misc=yes adds the formats list, which says if a card is in Master Duel.
    response = session.get(f"{API}/cardinfo.php", params={"misc": "yes"}, timeout=120)
    response.raise_for_status()
    data = response.json()["data"]
    CACHE_PATH.write_text(
        json.dumps({"version": version, "data": data}, ensure_ascii=False),
        encoding="utf-8",
    )
    return data
