"""Export the Drover icons. Run: uv run --with pillow python packaging/make_icon.py"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent


def main() -> None:
    img = Image.open(ROOT / "drover-512.png").convert("RGBA")
    sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]
    img.save(ROOT / "drover.ico", sizes=[(s, s) for s in sizes])
    img.resize((256, 256), Image.LANCZOS).save(ROOT / "drover-256.png")
    web = ROOT.parent / "src" / "drover" / "web"
    img.resize((128, 128), Image.LANCZOS).save(web / "favicon.png")
    img.save(web / "app-icon.ico", sizes=[(s, s) for s in sizes])  # pywebview on Windows needs .ico
    print("wrote drover.ico, drover-256.png, web/favicon.png, web/app-icon.ico")


if __name__ == "__main__":
    main()
