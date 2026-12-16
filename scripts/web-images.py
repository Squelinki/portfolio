"""
Web versions of the photos, made at publication time: GitHub Actions runs this script after
optimize-media.py and before the build, on its own copy. The originals stay untouched in the
repository, so a photo uploaded through the CMS can be of any size.

For each JPEG, PNG or WebP photo the page shows (the wheel photos and the portrait listed in
content/*.json), it writes into public/media/web/:
- WebP copies 480, 800, 1200 and 1600 px wide (never wider than the original): each screen
  downloads only the size it needs, so the wheel stays quick whatever the size of the uploads;
- a tiny preview of a few hundred bytes, shown blurred while the photo arrives;
- manifest.json, which the build reads (scripts/vite-site.mjs).
The copies keep the name of the original (samy-thiam-vivatech.jpg gives samy-thiam-vivatech-800.webp,
and so on): Google reads image names too. They carry no metadata (no date, phone model or GPS position).
Without this step the site still works: it shows the original files.

Usage: python3 scripts/web-images.py
Needs Pillow (pip install pillow).
"""
import base64
import io
import json
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
OUT = PUBLIC / "media" / "web"
WIDTHS = (480, 800, 1200, 1600)
QUALITY = 78
EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
# Folders whose images appear in the page as photos (the videos' posters and the share image do not).
FOLDERS = ("/media/photos/", "/media/site/")


def used_images() -> list[str]:
    """Paths such as /media/photos/x.jpg used by the content, except the share image (key "seo")."""
    found: set[str] = set()

    def walk(value, key: str = "") -> None:
        if key == "seo":
            return
        if isinstance(value, str):
            if value.startswith(FOLDERS) and Path(value).suffix.lower() in EXTENSIONS:
                found.add(value)
        elif isinstance(value, list):
            for item in value:
                walk(item)
        elif isinstance(value, dict):
            for k, item in value.items():
                walk(item, k)

    for file in sorted((ROOT / "content").glob("*.json")):
        walk(json.loads(file.read_text(encoding="utf-8")))
    return sorted(found)


def webp(image: Image.Image, quality: int, icc: bytes | None) -> bytes:
    buffer = io.BytesIO()
    extra = {"icc_profile": icc} if icc else {}
    image.save(buffer, "WEBP", quality=quality, method=6, **extra)
    return buffer.getvalue()


def write(target: Path, data: bytes) -> None:
    """Writes only when the content changed, so a second run touches nothing."""
    if target.exists() and target.read_bytes() == data:
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)


def build(path: str, stem: str, written: set[Path]) -> dict | None:
    source = PUBLIC / path.lstrip("/")
    with Image.open(source) as original:
        if getattr(original, "is_animated", False):
            return None
        original.load()
        icc = original.info.get("icc_profile")
        # A WebP already web-ready (no metadata, upright) can be served as it is at its own width,
        # instead of being compressed a second time.
        reusable = (
            original.format == "WEBP"
            and not original.info.get("exif")
            and not original.info.get("xmp")
            and original.getexif().get(0x0112, 1) == 1
        )
        image = ImageOps.exif_transpose(original)
    alpha = image.mode in ("RGBA", "LA", "PA") or (image.mode == "P" and "transparency" in image.info)
    image = image.convert("RGBA" if alpha else "RGB")
    width, height = image.size
    widths = sorted({w for w in WIDTHS if w < width} | {min(width, WIDTHS[-1])})
    folder = Path(path).parent.name
    variants = []
    for w in widths:
        frame = image if w == width else image.resize((w, max(1, round(height * w / width))), Image.Resampling.LANCZOS)
        target = OUT / folder / f"{stem}-{w}.webp"
        data = webp(frame, QUALITY, icc)
        if w == width and reusable and source.stat().st_size <= len(data):
            data = source.read_bytes()
        write(target, data)
        written.add(target)
        variants.append([w, f"/media/web/{folder}/{target.name}"])
    preview = None
    if not alpha:
        tiny = image.resize((20, max(1, round(height * 20 / width))), Image.Resampling.LANCZOS)
        preview = "data:image/webp;base64," + base64.b64encode(webp(tiny, 40, None)).decode("ascii")
    return {"width": width, "height": height, "variants": variants, "placeholder": preview}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, dict] = {}
    written: set[Path] = set()
    stems: dict[tuple[str, str], str] = {}
    problems = []
    for path in used_images():
        source = PUBLIC / path.lstrip("/")
        if not source.exists():
            continue  # the content check reports it
        folder, stem = Path(path).parent.name, Path(path).stem
        # Two originals with the same name and another extension (x.jpg and x.png) get distinct copies.
        if stems.get((folder, stem), path) != path:
            stem = f"{stem}-{Path(path).suffix.lstrip('.').lower()}"
        stems[(folder, Path(path).stem)] = path
        try:
            entry = build(path, stem, written)
        except Exception as error:  # an unreadable file: the site shows the original
            problems.append(f"{path} : {error}")
            continue
        if entry:
            manifest[path] = entry
    manifest_file = OUT / "manifest.json"
    write(manifest_file, (json.dumps(manifest, indent=1, sort_keys=True) + "\n").encode("utf-8"))
    written.add(manifest_file)
    # Copies of photos that are no longer used (only inside public/media/web, which is generated).
    for file in sorted(OUT.rglob("*")):
        if file.is_file() and file not in written:
            file.unlink()
    for line in problems:
        print(f"  ⚠ photo illisible, l’original sera affiché : {line}")
    total = sum(len(entry["variants"]) for entry in manifest.values())
    print(f"✓ Versions web : {len(manifest)} photo(s), {total} fichier(s) WebP dans public/media/web.")


if __name__ == "__main__":
    main()
