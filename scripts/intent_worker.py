"""Local intent worker. Input and context are transient, output only a decision."""
import json
import sys

from combined_gate import Detector


def main():
    detector = Detector("combined")
    for line in sys.stdin.buffer:
        current, previous = json.loads(line)
        print(detector(current, previous), flush=True)


if __name__ == "__main__":
    main()
