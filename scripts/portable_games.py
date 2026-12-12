"""Copy the five portable games' shared runtime and existing production artwork."""

from pathlib import Path
import gzip
import shutil

GAMES = Path(__file__).resolve().parents[1] / "standalone-games"
PORTABLE = {"harbour-donair", "harbour-candlepin", "parking-scramble", "last-spot", "pepperoni-rain"}


def copy_assets(slug, play_dir):
    """Called after the hub copies web/. Never publish project or build-tool files."""
    if slug not in PORTABLE:
        return
    shared = play_dir.parent / "shared"
    if not shared.exists():
        shared.mkdir()
        for asset in (GAMES / "portable" / "shared").iterdir():
            if asset.suffix == ".gz":
                (shared / asset.stem).write_bytes(gzip.decompress(asset.read_bytes()))
            else:
                shutil.copy2(asset, shared)
    source = GAMES / slug / "project"
    if slug == "parking-scramble":
        destination = play_dir / "art"
        destination.mkdir(exist_ok=True)
        for filename in ("dawn.jpg", "moraine.jpg", "louise.jpg"):
            shutil.copy2(source / "src" / "assets" / "art" / filename, destination)
    elif slug == "harbour-donair":
        destination = play_dir / "game"
        destination.mkdir(exist_ok=True)
        for image in (source / "public" / "game").iterdir():
            if image.suffix in {".png", ".jpg"}:
                shutil.copy2(image, destination)
