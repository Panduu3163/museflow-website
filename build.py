"""Copy the site into dist/, taking only the files the pages use. Run before uploading: python build.py"""
import pathlib
import re
import shutil

root = pathlib.Path(__file__).resolve().parent
dist = root / "dist"
pages = ["index.html", "privacy.html", "terms.html", "support.html", "404.html"]
files = pages + ["css/site.css", "js/site.js", "favicon.ico", "share.jpg", "robots.txt", "_headers"]

wanted = set(files)
for page in pages:
    wanted.update(re.findall(r'(?:src|href|poster|data-src|data-poster)="((?:media|css|js)/[^"]+)"', (root / page).read_text(encoding="utf-8")))

missing = sorted(f for f in wanted if not (root / f).is_file())
if missing:
    raise SystemExit("Missing files: " + ", ".join(missing))

for name in sorted(wanted):
    target = dist / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(root / name, target)

extra = sorted(str(p.relative_to(dist)).replace("\\", "/") for p in dist.rglob("*") if p.is_file())
extra = [p for p in extra if p not in wanted]
total = sum((dist / f).stat().st_size for f in wanted)
print(f"dist/: {len(wanted)} files, {total / 1_048_576:.1f} MB" + (f"; {len(extra)} unused files left in dist/" if extra else ""))
