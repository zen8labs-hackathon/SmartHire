"""Rebuild the private development preview for the supplied 77-slide member deck."""

import argparse
from datetime import datetime
import json
from pathlib import Path
import posixpath
import re
from uuid import NAMESPACE_URL, uuid5
from xml.etree import ElementTree
from zipfile import ZipFile


def read_slide(deck, number):
    xml = ElementTree.fromstring(deck.read(f"ppt/slides/slide{number}.xml"))
    lines = []
    for paragraph in xml.findall(".//{*}p"):
        text = "".join(
            node.text or "" if node.tag.endswith("}t") else "\n" if node.tag.endswith("}br") else ""
            for node in paragraph.iter()
        ).replace("\xa0", " ")
        lines.extend(s.strip() for s in text.splitlines() if s.strip() and s.strip() != str(number))

    links = ElementTree.fromstring(deck.read(f"ppt/slides/_rels/slide{number}.xml.rels"))
    targets = {link.get("Id"): link.get("Target") for link in links}
    pictures = []
    for picture in xml.findall(".//{*}pic"):
        blip = picture.find(".//{*}blip")
        size = picture.find(".//{*}xfrm/{*}ext")
        if blip is None or size is None:
            continue
        key = blip.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed")
        if key in targets:
            area = int(size.get("cx")) * int(size.get("cy"))
            pictures.append((area, posixpath.normpath("ppt/slides/" + targets[key])))
    # The largest placed picture excludes decorative illustrations.
    return lines, max(pictures)[1] if pictures else None


def profile(number, lines):
    def find(pattern):
        match = re.search(pattern, "\n".join(lines), re.I)
        return match.group(1).strip() if match else ""

    name = re.sub(r"^.*?(?:i'm |it's |do you know |jeg er )", "", lines[0].lstrip("/"), flags=re.I)
    name, _, description = name.rstrip(" ?^>:)").partition(" - ")
    birth = find(r"(?:YOB|DOB|Year of Birth)\s*:?\s*([\d/]+)")
    if "/" in birth:
        birth = datetime.strptime(birth, "%d/%m/%Y").date().isoformat()
    # Free-text introductions in this specific deck. Omit position, nicknames and quotes.
    intro = {
        2: lines[3:5], 4: lines[3:5], 11: [" ".join(lines[1:3]), " ".join(lines[3:5])],
        14: lines[6:10], 29: [" ".join(lines[4:6])], 38: lines[2:3], 55: lines[3:4],
        64: [description],
    }.get(number, [])
    hobby = find(r"Hobb(?:y|ies)\s*:\s*(.+)")
    return {
        "id": str(uuid5(NAMESPACE_URL, f"smart-hire:member-slide:{number}")),
        "username": name,
        "email": find(r"([\w.+-]+@[\w.-]+\.\w+)"),
        "fields": {
            "birthDate": birth,
            "about": "\n".join(filter(None, [*intro, hobby])),
            "phone": find(r"phone(?: number)?[ \t]*:?[ \t]*(\+?[\d.() -]+)"),
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pptx", type=Path)
    args = parser.parse_args()
    output = Path(__file__).resolve().parents[1] / ".employee-samples"
    samples = []
    with ZipFile(args.pptx) as deck:
        slides = [s for s in deck.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", s)]
        if len(slides) != 77:
            parser.error("Expected the 77-slide member deck.")
        for number in range(1, len(slides) + 1):
            lines, picture = read_slide(deck, number)
            if not picture or not re.search("YOB|DOB|Year of Birth", " ".join(lines), re.I):
                continue
            person = profile(number, lines)
            image = deck.read(picture)
            if not image.startswith((b"\x89PNG", b"\xff\xd8")):
                parser.error(f"Unsupported portrait on slide {number}.")
            samples.append((person, image))
    if len(samples) != 64:
        parser.error("The layout has changed. Review extraction rules first.")
    output.mkdir(mode=0o700, exist_ok=True)
    for person, image in samples:
        (output / person["id"]).write_bytes(image)
    index = json.dumps([p for p, _ in samples], ensure_ascii=False)
    (output / "index.json").write_text(index, encoding="utf-8")
    print(f"Created {len(samples)} local samples.")


if __name__ == "__main__":
    main()
