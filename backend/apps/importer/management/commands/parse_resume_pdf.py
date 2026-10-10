import json
from pathlib import Path

from django.core.management.base import BaseCommand

from apps.importer.hh import extract_lines, looks_like_hh, parse_lines


class Command(BaseCommand):
    help = "Run the hh.ru resume parser on a PDF and print the draft (for tuning the parser)."

    def add_arguments(self, parser):
        parser.add_argument("path", type=Path)
        parser.add_argument(
            "--lines", action="store_true", help="Also print the extracted lines and segments"
        )

    def handle(self, path: Path, lines: bool, **options):
        extracted = extract_lines(path.read_bytes())
        if lines:
            for line in extracted:
                parts = " | ".join(
                    f"{s.x0:5.0f}{'*' if s.bold else ' '} {s.text}" for s in line.segments
                )
                self.stdout.write(parts)
            self.stdout.write("")
        self.stdout.write(f"Looks like hh.ru: {looks_like_hh(extracted)}")
        self.stdout.write(json.dumps(parse_lines(extracted), ensure_ascii=False, indent=2))
