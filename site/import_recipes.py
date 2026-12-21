"""Run ./sandbox python3 import_recipes.py BATCH_ID after prepare-import.mjs."""
import json
import os
from pathlib import Path
import re
import sqlite3
import sys

HOME = Path.home()
DATABASE = HOME / "recipes.sqlite3"

SCHEMA = """
CREATE TABLE IF NOT EXISTS recipes (
    id INTEGER PRIMARY KEY,
    source_id INTEGER UNIQUE,
    source_url TEXT UNIQUE,
    title TEXT NOT NULL,
    credit TEXT,
    description TEXT,
    original_yield TEXT,
    cooking_time TEXT,
    minutes REAL,
    notes TEXT NOT NULL,
    metadata TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS collections (name TEXT PRIMARY KEY NOT NULL);
CREATE TABLE IF NOT EXISTS recipe_collections (
    recipe_id INTEGER REFERENCES recipes ON DELETE CASCADE,
    collection TEXT REFERENCES collections(name) ON DELETE CASCADE,
    PRIMARY KEY (recipe_id, collection)
) WITHOUT ROWID;
"""
for table in ("ingredients", "instructions"):
    SCHEMA += f"""
    CREATE TABLE IF NOT EXISTS {table} (
        recipe_id INTEGER REFERENCES recipes ON DELETE CASCADE,
        section_position INTEGER,
        section TEXT,
        position INTEGER,
        text TEXT NOT NULL,
        PRIMARY KEY (recipe_id, section_position, position)
    ) WITHOUT ROWID;
    """


def load(db, batch):
    db.execute("PRAGMA foreign_keys = ON")
    with db:
        db.executescript("BEGIN IMMEDIATE;\n" + SCHEMA)
        added = {}
        seen = set()
        for recipe in batch["recipes"]:
            fields = recipe.copy()
            key = fields.pop("source_id")
            url = fields.pop("source_url")
            if key in seen:
                raise ValueError("Repeated source ID")
            seen.add(key)
            existing = db.execute("SELECT source_url FROM recipes WHERE source_id=?", (key,)).fetchone()
            if existing:
                if existing != (url,):
                    raise ValueError("Conflicting source ID")
                continue  # Preserve existing edits, including child rows.
            time = fields.get("cooking_time") or {}
            values = (key, url, fields.pop("title"), fields.pop("credit", None),
                      fields.pop("description", None), fields.pop("yield", None),
                      time.get("display"), time.get("minutes"),
                      json.dumps(fields.pop("notes", [])), json.dumps(fields))
            added[key] = db.execute("""
                INSERT INTO recipes(source_id,source_url,title,credit,description,
                    original_yield,cooking_time,minutes,notes,metadata)
                VALUES (?,?,?,?,?,?,?,?,?,?)""", values).lastrowid

        for table in ("ingredients", "instructions", "recipe_collections"):
            linked = set()
            for row in batch[table]:
                key = row["source_id"]
                if key not in seen:
                    raise ValueError("Unknown recipe")
                if key not in added:
                    continue
                linked.add(key)
                if table == "recipe_collections":
                    name = row["collection"]
                    db.execute("INSERT INTO collections VALUES (?) ON CONFLICT DO NOTHING", (name,))
                    db.execute("INSERT INTO recipe_collections VALUES (?,?)", (added[key], name))
                else:
                    db.execute(f"INSERT INTO {table} VALUES (?,?,?,?,?)",
                               (added[key], row["section_position"], row["section"],
                                row["position"], row["text"]))
            if table != "recipe_collections" and linked != added.keys():
                raise ValueError("Missing " + table)
        if db.execute("PRAGMA foreign_key_check").fetchone():
            raise ValueError("Broken recipe reference")
    return len(added)


if __name__ == "__main__":
    if len(sys.argv) != 2 or not re.fullmatch("[0-9a-f]{16}", sys.argv[1]):
        sys.exit(__doc__)
    os.umask(0o077)
    batch = json.loads((HOME / "recipe-imports" / (sys.argv[1] + ".json")).read_text())
    db = sqlite3.connect(DATABASE)
    try:
        print(DATABASE, load(db, batch), "recipes added")
    finally:
        db.close()
