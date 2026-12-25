"""Build the offline HTML or check it without writing. Python 3.10+."""
import argparse
from pathlib import Path

SRC = Path(__file__).resolve().parent
VENDOR = SRC.parent / "vendor"
OUT = SRC.parent / "docs" / "etch.html"
PARTS = {
    "LESSONSTYLE": SRC / "novice.css",
    "HMI": SRC / "hmi.css",
    "STRIP": SRC / "strip.js",
    "CSS": SRC / "style.css",
    "DESKSTYLE": SRC / "desk.css",
    "CONSOLESTYLE": SRC / "console.css",
    "OPERATOR": SRC / "operator.js",
    "NOTICE": VENDOR / "THREE-LICENSE.txt",
    "VENDOR": VENDOR / "three.r160.min.js",
    **{name.upper(): SRC / f"{name}.js"
       for name in ("engine", "fleet", "playback", "training", "desk", "pro",
                    "sources", "kinematics", "machine", "lab", "exercise", "ui", "novice")},
}


def render():
    text = (SRC / "panel.html").read_text(encoding="utf-8-sig")
    for key, path in PARTS.items():
        token = f"<!--{key}-->"
        if text.count(token) != 1:
            raise ValueError(f"Expected one {token} in panel.html")
        text = text.replace(token, path.read_text(encoding="utf-8-sig"))
    return text


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Compare only")
    opts = parser.parse_args()
    text = render()
    if not opts.check:
        if OUT.resolve() != OUT:
            raise SystemExit("Refusing to write through a link.")
        OUT.parent.mkdir(exist_ok=True)
        OUT.write_bytes(text.encode("utf-8"))
    if not OUT.is_file() or OUT.read_text(encoding="utf-8") != text:
        raise SystemExit("HTML differs from source. Run python src/build.py.")
    print("PASS  docs/etch.html matches source, vendor and notice.")


if __name__ == "__main__":
    main()
