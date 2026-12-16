"""
Makes the photos uploaded through the CMS light enough for the web, at publication time.
GitHub Actions runs it before each build, on its own copy: the originals stay untouched in the
repository.

- A JPEG, PNG or WebP image that is too big (longest side over MAX_SIDE px, or heavier than
  MAX_BYTES), turned by its phone (EXIF orientation) or carrying a GPS position is resized,
  turned upright and saved again in the same format and under the same name, without its
  metadata (date, phone model, GPS position).
- Light files are left as they are, so running it twice changes nothing.

Usage: python3 scripts/optimize-media.py public/media
Needs Pillow (pip install pillow).
"""
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

MAX_SIDE = 1800
MAX_BYTES = 450_000
EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ORIENTATION = 0x0112
GPS_INFO = 0x8825


def reasons(path: Path, image: Image.Image) -> list[str]:
    found = []
    if max(image.size) > MAX_SIDE:
        found.append(f"{image.size[0]}×{image.size[1]} px")
    if path.stat().st_size > MAX_BYTES:
        found.append(f"{path.stat().st_size // 1000} Ko")
    exif = image.getexif()
    if exif.get(ORIENTATION, 1) != 1:
        found.append("orientation")
    if GPS_INFO in exif:
        found.append("position GPS")
    return found


def save(image: Image.Image, target: Path, suffix: str, icc: bytes | None) -> None:
    extra = {"icc_profile": icc} if icc else {}
    if suffix in (".jpg", ".jpeg"):
        image.convert("RGB").save(target, "JPEG", quality=82, optimize=True, progressive=True, **extra)
    elif suffix == ".webp":
        image.save(target, "WEBP", quality=80, method=6, **extra)
    else:
        image.save(target, "PNG", optimize=True, **extra)


def optimize(path: Path) -> str | None:
    suffix = path.suffix.lower()
    with Image.open(path) as source:
        if getattr(source, "is_animated", False):
            return None
        why = reasons(path, source)
        if not why:
            return None
        source.load()
        icc = source.info.get("icc_profile")
        image = ImageOps.exif_transpose(source)
    before_size, before_bytes = image.size, path.stat().st_size
    image.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
    if suffix in (".jpg", ".jpeg") and image.mode not in ("RGB", "L"):
        image = image.convert("RGB")
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False, dir=path.parent) as handle:
        temp = Path(handle.name)
    try:
        save(image, temp, suffix, icc)
        # Same size in pixels and hardly lighter (under 10 %): keep the original, unless it had to
        # lose its metadata. This also keeps a second run from saving the same photo again.
        privacy = "orientation" in why or "position GPS" in why
        if image.size == before_size and temp.stat().st_size > before_bytes * 0.9 and not privacy:
            return None
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)
    return (
        f"{path}: {before_bytes // 1000} Ko → {path.stat().st_size // 1000} Ko, "
        f"{before_size[0]}×{before_size[1]} → {image.size[0]}×{image.size[1]} ({', '.join(why)})"
    )


def main(folder: Path) -> None:
    done = [line for path in sorted(folder.rglob("*")) if path.suffix.lower() in EXTENSIONS and (line := optimize(path))]
    for line in done:
        print("  " + line)
    print(f"✓ Images : {len(done)} allégée(s), les autres étaient déjà prêtes.")


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "public/media"))
