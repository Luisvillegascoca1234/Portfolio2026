"""The standalone demos that can be linked from the portfolio."""


DEMO_ASSETS = {
    "corteza": (
        "after.webp", "before.webp", "corteza.svg", "hero.webp",
        "look-1.webp", "look-2.webp", "look-3.webp", "studio.webp",
    ),
    "umbral": (
        "barlow-condensed-800-italic.woff2", "barlow-condensed-800-normal.woff2",
        "barlow-condensed-900-normal.woff2", "barlowcondensed-ofl.txt",
        "class-1.webp", "class-2.webp", "class-3.webp", "hero.webp",
        "manrope-ofl.txt", "manrope.woff2", "training-conditioning.mp4",
        "training-mobility.mp4", "training-strength.mp4",
    ),
    "cota-alta": (
        "hero.webp", "lot-1.webp", "lot-2.webp", "lot-3.webp", "origin.webp", "qr-encoder.js",
    ),
}
DEMO_FILES = {
    f"demos/{demo}/index.html": tuple(
        f"demos/{demo}/{name}"
        for name in ("index.html", "app.js", "styles.css", *(f"assets/{asset}" for asset in assets))
    )
    for demo, assets in DEMO_ASSETS.items()
}
