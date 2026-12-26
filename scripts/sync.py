"""Syncs the card CSV, and optionally the card images, with YGOPRODeck.

    python sync.py             rebuild resources/monsters.csv and public/monsters.csv.gz
    python sync.py --images    also process and upload images the bucket is missing
    python sync.py --offline   use the cached dump, no API calls
    python sync.py --yes       skip the confirmation prompts
"""

import argparse
import csv
import gzip
import io
import sys

from cardinfo import RESOURCES, ROOT, load_cards, make_session

CSV_PATH = RESOURCES / "monsters.csv"
GZIP_PATH = ROOT / "public" / "monsters.csv.gz"

COLUMNS = ["id", "name", "frame", "attribute", "level", "type", "atk", "def", "md", "arrows"]

LINK_ARROWS = {
    "Top-Left": "TL",
    "Top": "T",
    "Top-Right": "TR",
    "Left": "L",
    "Right": "R",
    "Bottom-Left": "BL",
    "Bottom": "B",
    "Bottom-Right": "BR",
}

FRAMES = {
    "normal",
    "effect",
    "ritual",
    "fusion",
    "synchro",
    "xyz",
    "link",
    "normal_pendulum",
    "effect_pendulum",
    "ritual_pendulum",
    "fusion_pendulum",
    "synchro_pendulum",
    "xyz_pendulum",
}
ATTRIBUTES = {"DARK", "DIVINE", "EARTH", "FIRE", "LIGHT", "WATER", "WIND"}
TYPES = {
    "Aqua",
    "Beast",
    "Beast-Warrior",
    "Creator God",
    "Cyberse",
    "Dinosaur",
    "Divine-Beast",
    "Dragon",
    "Fairy",
    "Fiend",
    "Fish",
    "Illusion",
    "Insect",
    "Machine",
    "Plant",
    "Psychic",
    "Pyro",
    "Reptile",
    "Rock",
    "Sea Serpent",
    "Spellcaster",
    "Thunder",
    "Warrior",
    "Winged Beast",
    "Wyrm",
    "Zombie",
}


def confirm_action(message):
    choice = input(f"\n{message} (Y/N/Enter to continue): ").strip().lower()
    if choice == "n":
        print("Operation cancelled by user.")
        sys.exit(0)


def is_monster(card):
    # Excludes spells, traps, skills and tokens.
    return "Monster" in card["type"]


def clean_stat(value):
    """'?' stats are null or -1 in the API, and always -1 in the CSV."""
    return -1 if value is None else int(value)


def to_row(card):
    is_link = card["frameType"] == "link"
    level = card.get("linkval") if is_link else card.get("level")
    formats = card["misc_info"][0].get("formats", [])
    markers = set(card.get("linkmarkers") or ()) if is_link else ()
    return {
        "id": card["id"],
        "name": card["name"],
        "frame": card["frameType"],
        "attribute": card.get("attribute"),
        "level": -1 if level is None else level,
        "type": card["race"],
        "atk": clean_stat(card.get("atk")),
        # Link monsters have no DEF, which is not the same as '?'.
        "def": "" if is_link else clean_stat(card.get("def")),
        "md": int("Master Duel" in formats),
        "arrows": " ".join(code for name, code in LINK_ARROWS.items() if name in markers),
    }


def is_valid(row):
    return (
        row["frame"] in FRAMES
        and row["attribute"] in ATTRIBUTES
        and row["type"] in TYPES
        and row["level"] >= 0
    )


def read_csv():
    if not CSV_PATH.exists():
        return {}
    with open(CSV_PATH, encoding="utf-8", newline="") as f:
        return {row["id"]: row for row in csv.DictReader(f)}


def write_csv(rows):
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, COLUMNS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    data = buffer.getvalue().encode("utf-8")
    CSV_PATH.write_bytes(data)
    # A fixed mtime keeps the file identical when the data has not changed.
    GZIP_PATH.write_bytes(gzip.compress(data, compresslevel=9, mtime=0))


def print_changes(old, rows):
    new = {str(row["id"]): {k: str(v) for k, v in row.items()} for row in rows}
    added = [new[i] for i in new if i not in old]
    removed = [old[i] for i in old if i not in new]
    changed = [(old[i], new[i]) for i in new if i in old and old[i] != new[i]]

    for label, cards in [("Added", added), ("Removed", removed)]:
        print(f"{label}: {len(cards)}")
        for card in cards[:20]:
            print("   ", ",".join(card.values()))
    print(f"Changed: {len(changed)}")
    for before, after in changed[:20]:
        diff = [f"{k} {before.get(k)} -> {v}" for k, v in after.items() if before.get(k) != v]
        print("   ", after["name"], "|", ", ".join(diff))

    return bool(added or removed or changed)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--images", action="store_true")
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--yes", action="store_true")
    args = parser.parse_args()

    session = make_session()
    monsters = [card for card in load_cards(session, args.offline) if is_monster(card)]

    rows = [to_row(card) for card in monsters]
    rejected = [row for row in rows if not is_valid(row)]
    if rejected:
        print(f"\nSkipping {len(rejected)} malformed entries:")
        for row in rejected:
            print("   ", ",".join(str(v) for v in row.values()))
    rows = sorted((row for row in rows if is_valid(row)), key=lambda row: row["id"])
    print(f"{len(rows)} monsters, {sum(row['md'] for row in rows)} of them in Master Duel.")

    if print_changes(read_csv(), rows):
        if not args.yes:
            confirm_action(f"Ready to write {CSV_PATH}. Proceed?")
        write_csv(rows)
        print(f"Wrote {CSV_PATH} and {GZIP_PATH}")
    else:
        print("The CSV is up to date.")

    if args.images:
        # Imported here so that a plain CSV sync only needs requests.
        from sync_images import sync_images

        valid_ids = {row["id"] for row in rows}
        sync_images(
            session,
            [card for card in monsters if card["id"] in valid_ids],
            confirm=None if args.yes else confirm_action,
        )


if __name__ == "__main__":
    main()
