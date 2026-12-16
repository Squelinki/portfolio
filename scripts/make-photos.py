"""
Optional: builds neat gallery photos (public/media/photos/*.webp) from the original files.
With the CMS you can also upload photos as they are: the build makes them lighter.

Usage:  python3 scripts/make-photos.py <folder with the original photos>
Needs Pillow (pip install pillow). Each photo is cropped to 3:2, resized to 1080 × 720 and saved
as WebP. A "fit" photo (a poster) is not cropped: it sits on a blurred copy of itself. Edit PHOTOS to add, remove or re-crop a photo:
(cx, cy) is the centre of the crop (0 = left/top, 0.5 = middle, 1 = right/bottom) and "zoom" > 1
crops tighter around that point.
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps

HEIGHT = 720
QUALITY = 70
PHOTOS = [
    # (original file, output name, ratio, cx, cy, zoom). The output name is the file name Google
    # sees: a few words that describe the photo, with "samy-thiam" when Samy is in it.
    ("IMG_2354.jpg", "samy-thiam-hosting-microsoft-booth-theatre", (3, 2), 0.62, 0.62, 1.15),
    ("IMG_2350.jpg", "samy-thiam-microsoft-booth-theatre-tech-for-retail", (3, 2), 0.5, 0.53, 1.0),
    ("IMG_2449.jpg", "tech-for-retail-danone-microsoft-keynote", (3, 2), 0.5, 0.5, 1.0),
    ("IMG_2444.jpg", "samy-thiam-microsoft-booth-team-tech-for-retail", (3, 2), 0.5, 0.5, 1.0),
    ("IMG_2447.jpg", "samy-thiam-microsoft-booth-tech-for-retail", (3, 2), 0.5, 0.3, 1.0),
    ("IMG_2439.jpg", "samy-thiam-tech-for-retail-front-row", (3, 2), 0.5, 0.5, 1.0),
    ("IMG_1928.jpg", "microsoft-frontier-tour-paris-keynote", (3, 2), 0.5, 0.5, 1.0),
    ("IMG_1924.jpg", "microsoft-frontier-tour-paris-club-med", (3, 2), 0.5, 0.5, 1.0),
    ("aws-summit.png", "aws-summit-paris-community-lounge", (3, 2), 0.5, 0.556, 1.0),
    ("vivatech-wahl.png", "samy-thiam-vivatech-la-poste-philippe-wahl", (3, 2), 0.5, 0.369, 1.0),
    ("vivatech-duo.png", "samy-thiam-vivatech-la-poste-booth", (3, 2), 0.5, 0.523, 1.0),
]


def crop_to(im: Image.Image, ratio: tuple[int, int], cx: float, cy: float, zoom: float) -> Image.Image:
    rw, rh = ratio
    w, h = im.size
    # Largest window with the right ratio, made smaller by the zoom.
    cw, ch = (h * rw / rh, h) if w / h > rw / rh else (w, w * rh / rw)
    cw, ch = cw / zoom, ch / zoom
    x = min(max(cx * w - cw / 2, 0), w - cw)
    y = min(max(cy * h - ch / 2, 0), h - ch)
    return im.crop((round(x), round(y), round(x + cw), round(y + ch)))


def fit_on_blur(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    """The whole image, centred on a blurred and darkened copy of itself that fills the frame."""
    w, h = size
    back = crop_to(im, (w, h), 0.5, 0.5, 1.0).resize(size, Image.LANCZOS)
    back = back.filter(ImageFilter.GaussianBlur(28)).point(lambda v: int(v * 0.55))
    front = im.copy()
    front.thumbnail(size, Image.LANCZOS)
    back.paste(front, ((w - front.width) // 2, (h - front.height) // 2))
    return back


def main(src: Path) -> None:
    out = Path(__file__).resolve().parent.parent / "public" / "media" / "photos"
    out.mkdir(parents=True, exist_ok=True)
    for name, slug, ratio, cx, cy, zoom in PHOTOS:
        im = ImageOps.exif_transpose(Image.open(src / name)).convert("RGB")
        width = round(HEIGHT * ratio[0] / ratio[1])
        if zoom == "fit":
            im = fit_on_blur(im, (width, HEIGHT))
        else:
            im = crop_to(im, ratio, cx, cy, zoom).resize((width, HEIGHT), Image.LANCZOS)
        target = out / f"{slug}.webp"
        im.save(target, "WEBP", quality=QUALITY, method=6)
        print(f"{target.name}: {width}x{HEIGHT}, {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
