import argparse
import base64
import io
import json
import re
import sys
import unicodedata
from datetime import datetime
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError
from pillow_heif import register_heif_opener


register_heif_opener(thumbnails=False)


def write_webp(image, destination, size, quality):
    resized = image.copy()
    resized.thumbnail((size, size), Image.Resampling.LANCZOS)
    for selected_quality in range(quality, 34, -5):
        output = io.BytesIO()
        resized.save(output, format="WEBP", quality=selected_quality, method=6)
        if output.tell() <= 400 * 1024:
            destination.write_bytes(output.getvalue())
            return resized.size
    raise ValueError(f"{destination.name}: image exceeds 400 KB")


def verify_gallery(root, gallery, manifest):
    failures = []
    output = root / "frontend" / "photos" / gallery
    expected = {}
    for group in manifest.get("groups", []):
        for photo in group.get("photos", []):
            name = photo.get("file", "")
            if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name):
                failures.append("Invalid photo filename")
                continue
            if not isinstance(photo.get("alt"), str) or not photo["alt"].strip():
                failures.append(f"{name}: alt text is empty")
            expected[name] = photo
            preview = photo.get("preview", "")
            if not isinstance(preview, str) or not preview.startswith("data:image/webp;base64,") or len(preview) > 1024:
                failures.append(f"{name}: preview is missing or exceeds 1 KB")
            else:
                try:
                    with Image.open(io.BytesIO(base64.b64decode(preview.split(",", 1)[1], validate=True))) as image:
                        image.load()
                        if image.format != "WEBP" or max(image.size) > 32 or image.getexif() or any(key in image.info for key in ("exif", "xmp", "icc_profile", "comment")):
                            failures.append(f"{name}: invalid preview")
                except (ValueError, OSError):
                    failures.append(f"{name}: unreadable preview")
            for variant in ("full", "thumb"):
                path = output / variant / f"{name}.webp"
                if not path.is_file():
                    failures.append(f"{variant}/{name}: image is missing")
    for variant, limit in (("full", 1600), ("thumb", 600)):
        for path in sorted((output / variant).glob("*.webp")):
            name = path.stem
            photo = expected.get(name)
            if photo is None:
                failures.append(f"{variant}/{name}: image is absent from manifest")
            if not path.resolve().is_relative_to(root):
                failures.append(f"{variant}/{name}: image path leaves the project")
                continue
            with Image.open(path) as image:
                if image.getexif() or any(key in image.info for key in ("exif", "xmp", "icc_profile", "comment")):
                    failures.append(f"{variant}/{name}: metadata remains")
                if max(image.size) > limit:
                    failures.append(f"{variant}/{name}: dimensions exceed limit")
                if variant == "full" and photo and image.size != (photo.get("w"), photo.get("h")):
                    failures.append(f"{name}: manifest dimensions do not match")
            if path.stat().st_size > 400 * 1024:
                failures.append(f"{variant}/{name}: image exceeds 400 KB")
    return failures


def prepare_gallery(root, gallery):
    originals = root / "photos-original" / gallery
    output = root / "frontend" / "photos" / gallery
    manifest_path = root / "frontend" / "data" / f"{gallery}.json"
    for path in (originals, output, manifest_path.parent):
        if not path.resolve().is_relative_to(root):
            raise ValueError("Gallery path must remain within the project")
    if not originals.is_dir():
        raise ValueError("Original photo directory does not exist")
    mapping_path = originals / ".photo-map.json"
    mapping = json.loads(mapping_path.read_text(encoding="utf-8")) if mapping_path.exists() else {}
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"title": "", "intro": "", "groups": []}
    entries = {photo["file"]: photo for group in manifest["groups"] for photo in group["photos"]}
    used_names = set(mapping.values()) | set(entries)
    for variant in ("full", "thumb"):
        if not (output / variant).resolve().is_relative_to(root):
            raise ValueError("Output path must remain within the project")
        (output / variant).mkdir(parents=True, exist_ok=True)
    added = []
    for source in sorted(originals.iterdir()):
        if source.suffix.lower() not in (".jpg", ".jpeg", ".png", ".heic", ".heif"):
            continue
        if source.is_symlink() or not source.resolve().is_relative_to(originals.resolve()):
            raise ValueError("Linked originals are not supported")
        name = mapping.get(source.name)
        if name is None:
            normalized = unicodedata.normalize("NFKD", source.stem).encode("ascii", "ignore").decode().lower()
            base = re.sub(r"[^a-z0-9]+", "-", normalized).strip("-") or "photo"
            name = base
            suffix = 2
            while name in used_names:
                name = f"{base}-{suffix}"
                suffix += 1
            mapping[source.name] = name
            used_names.add(name)
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name):
            raise ValueError("Invalid stored photo filename")
        with Image.open(source) as opened:
            exif = opened.getexif()
            capture_time = exif.get_ifd(34665).get(36867, exif.get(36867, exif.get(306, "")))
            try:
                captured = datetime.strptime(capture_time, "%Y:%m:%d %H:%M:%S").isoformat()
            except (ValueError, TypeError):
                captured = "9999"
            oriented = ImageOps.exif_transpose(opened).convert("RGB")
            clean = Image.frombytes("RGB", oriented.size, oriented.tobytes())
            width, height = write_webp(clean, output / "full" / f"{name}.webp", 1600, 80)
            write_webp(clean, output / "thumb" / f"{name}.webp", 600, 75)
            preview = clean.copy()
            preview.thumbnail((32, 32), Image.Resampling.LANCZOS)
            preview_output = io.BytesIO()
            preview.save(preview_output, format="WEBP", quality=25, method=6)
            if preview_output.tell() > 720:
                preview.thumbnail((16, 16), Image.Resampling.LANCZOS)
                preview_output = io.BytesIO()
                preview.save(preview_output, format="WEBP", quality=15, method=6)
            preview_data = "data:image/webp;base64," + base64.b64encode(preview_output.getvalue()).decode("ascii")
            if len(preview_data) > 1024:
                raise ValueError(f"{name}: preview exceeds 1 KB")
        if name in entries:
            entries[name]["w"], entries[name]["h"] = width, height
            entries[name]["preview"] = preview_data
        else:
            added.append((captured, source.name, {"file": name, "alt": "", "caption": "", "w": width, "h": height, "preview": preview_data}))
    if added:
        unsorted = next((group for group in manifest["groups"] if group.get("name") == "unsorted"), None)
        if unsorted is None:
            unsorted = {"name": "unsorted", "dates": "", "blurb": "", "photos": []}
            manifest["groups"].append(unsorted)
        unsorted["photos"].extend(item[2] for item in sorted(added, key=lambda item: (item[0], item[1])))
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    mapping_path.write_text(json.dumps(mapping, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("gallery")
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    arguments = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", arguments.gallery):
        parser.error("Gallery name must contain lowercase letters, digits, or hyphens")
    project_root = arguments.root.resolve()
    try:
        if arguments.verify:
            manifest_path = project_root / "frontend" / "data" / f"{arguments.gallery}.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            failures = verify_gallery(project_root, arguments.gallery, manifest)
            for failure in failures:
                print(failure)
            sys.exit(1 if failures else 0)
        manifest = prepare_gallery(project_root, arguments.gallery)
        print(f"Photos prepared: {sum(len(group['photos']) for group in manifest['groups'])}")
    except (OSError, ValueError, UnidentifiedImageError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
