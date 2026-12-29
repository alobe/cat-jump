"""Keep the original ski-only packaging command available."""
import sys
from pathlib import Path

from build import pack

if __name__ == "__main__":
    pack("cat-ski", Path(sys.argv[1]) if len(sys.argv) > 1 else None)
