"""Publish the exact Three.js builds used by the original kitchen party games."""
from hashlib import sha256
from pathlib import Path

VENDOR = Path(__file__).resolve().parents[1] / "standalone-games" / "three-shared"
CHECKSUMS = {
    "0.128.0/three.min.js": "9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2",
    "0.128.0/LICENSE.txt": "7dddf7c5b8fd10ee654db8857d75d104b5557889aa5a91fc4ca545ea7c07062f",
    "0.185.1/three.module.min.js": "86bcee248b64f44bcfc23c331ae74619061957d59cab040171dcb6fb5900beb6",
    "0.185.1/three.core.min.js": "05b2609338c76cd65daf74f3ac515bc9a5045e1b3b33edc07d8c9bd55250fa90",
    "0.185.1/LICENSE.txt": "8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc",
}

CLASSIC = ("game.html", "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
           "0.128.0/three.min.js")
GAMES = {
    "souwester-survival": CLASSIC,
    "some-good-kitchen-party": CLASSIC,
    "kitchen-party-outta-hand": (
        "main.js", "https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.min.js",
        "0.185.1/three.module.min.js",
    ),
}


def publish(dist):
    """Run once after all game shells and other shared assets have been placed."""
    play = Path(dist) / "play"
    # Miniature Jellybean Row and Rideau Lockmaster load this only on request.
    versions = {"0.185.1"} if any((play / slug).exists() for slug in ("jellybean-row", "rideau-lockmaster")) else set()
    for slug, (filename, external, name) in GAMES.items():
        directory = play / slug
        if not directory.exists():  # Hidden catalogue entries have no release.
            continue
        file = directory / filename
        text = file.read_text(encoding="utf-8")
        local = "/play/shared/three/" + name
        if external not in text and local not in text:
            raise ValueError(f"{slug} has changed its Three.js dependency. Review the pinned version.")
        text = text.replace(external, local).replace("<!-- Three.js CDN -->", "")
        file.write_text(text, encoding="utf-8")
        versions.add(name.split("/", 1)[0])

    for name, checksum in CHECKSUMS.items():
        if name.split("/", 1)[0] in versions:
            source = (VENDOR / name).read_bytes()
            if sha256(source).hexdigest() != checksum:
                raise ValueError(f"Unexpected Three.js file contents in {name}")
            output = play / "shared" / "three" / name
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_bytes(source)
