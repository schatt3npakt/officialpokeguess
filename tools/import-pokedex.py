"""Import Pokédex facts and debut-game entries from a pinned PokéAPI snapshot."""
import csv
import io
import json
import re
from collections import defaultdict
from pathlib import Path
from urllib.request import urlopen

REVISION = "de6760be38b60a3024f1d9054330ff265f0dc619"
SOURCE = f"https://raw.githubusercontent.com/PokeAPI/pokeapi/{REVISION}/data/v2/csv/"
DATA = Path(__file__).resolve().parents[1] / "www" / "data"
GERMAN_TRANSLATIONS = Path(__file__).with_name("pokedex-de-translations.json")
LANGUAGES = ("en", "de", "fr", "it")

def read_csv(name):
    with urlopen(f"{SOURCE}{name}.csv", timeout=30) as response:
        return list(csv.DictReader(io.StringIO(response.read().decode("utf-8"))))


def write_species_data(file, data):
    rows = [
        f"  {json.dumps(species_id)}: {json.dumps(entry, ensure_ascii=False, separators=(',', ':'))}"
        for species_id, entry in data.items()
    ]
    (DATA / file).write_text("{\n" + ",\n".join(rows) + "\n}\n", encoding="utf-8")


def first_game_entries(pokemon, language_codes):
    german_translations = json.loads(GERMAN_TRANSLATIONS.read_text(encoding="utf-8"))
    release_order = {row["id"]: int(row["order"]) for row in read_csv("version_groups")}
    versions = {row["id"]: row for row in read_csv("versions")}
    texts = defaultdict(lambda: defaultdict(dict))
    for row in read_csv("pokemon_species_flavor_text"):
        species_id = row["species_id"]
        language = language_codes[row["language_id"]]
        if species_id in pokemon and language in LANGUAGES:
            # Remove discretionary hyphens and line/page breaks left by the game layout.
            text = " ".join(re.sub(r"\u00ad\s*", "", row["flavor_text"]).split())
            if text:
                texts[species_id][row["version_id"]][language] = text

    version_names = defaultdict(dict)
    for row in read_csv("version_names"):
        language = language_codes[row["local_language_id"]]
        if language in LANGUAGES:
            version_names[row["version_id"]][language] = f"Pokémon {row['name'].strip()}"

    def by_release(version_id):
        group = versions[version_id]["version_group_id"]
        return release_order[group], int(version_id)

    games, entries = {}, {}
    for species_id in pokemon:
        if not texts[species_id]:
            raise ValueError(f"No game entry for species {species_id}")
        version_id = min(texts[species_id], key=by_release)
        translations = texts[species_id][version_id]
        game = versions[version_id]["identifier"]
        if "en" not in translations or not all(lang in version_names[version_id] for lang in LANGUAGES):
            raise ValueError(f"Incomplete source game data for species {species_id} ({game})")
        if not translations.get("de"):
            german = german_translations.get(game, {}).get(species_id)
            if not german:
                raise ValueError(f"Missing German translation for species {species_id} ({game})")
            translations["de"] = german
        games[game] = version_names[version_id]
        entries[species_id] = {"game": game, "text": translations}
    return {"games": games, "entries": entries}


def main():
    names_file = DATA / "pokemon.json"
    pokemon = json.loads(names_file.read_text(encoding="utf-8"))
    language_codes = {row["id"]: row["identifier"] for row in read_csv("languages")}
    species_names = {}
    for row in read_csv("pokemon_species_names"):
        species_id = row["pokemon_species_id"]
        language = language_codes[row["local_language_id"]]
        if species_id in pokemon and language in LANGUAGES:
            species_names[species_id, language] = row

    default_forms = {
        row["species_id"]: row
        for row in read_csv("pokemon")
        if row["is_default"] == "1" and row["species_id"] in pokemon
    }

    entries = {}
    for species_id, existing in pokemon.items():
        italian_name = species_names[species_id, "it"]["name"].strip()
        categories = {
            language: species_names[species_id, language]["genus"].strip()
            for language in LANGUAGES
        }
        form = default_forms[species_id]
        height = int(form["height"]) / 10  # decimetres to metres
        weight = int(form["weight"]) / 10  # hectograms to kilograms
        if not italian_name or not all(categories.values()) or height <= 0 or weight <= 0:
            raise ValueError(f"Incomplete data for species {species_id}")
        existing["name"]["it"] = italian_name
        entries[species_id] = {"category": categories, "height": height, "weight": weight}

    descriptions = first_game_entries(pokemon, language_codes)
    names_file.write_text(json.dumps(pokemon, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    write_species_data("species.json", entries)
    (DATA / "species-descriptions.json").write_text(
        json.dumps(descriptions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Imported facts and earliest available game entries for {len(entries)} species")


if __name__ == "__main__":
    main()
