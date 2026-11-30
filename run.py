"""
CHAWDA AI - Single-Command Launcher
Starts the backend API, serves the modern glassmorphism frontend, and provides the embeddable widget.
"""

import sys
import os

# Ensure UTF-8 output even on legacy Windows code pages
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

# Ensure backend directory is in python path
current_dir = os.path.dirname(os.path.abspath(__file__))
backend_dir = os.path.join(current_dir, "backend")
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

try:
    import uvicorn
except ImportError:
    print("[ERROR] Uvicorn not found. Please run: pip install -r backend/requirements.txt")
    sys.exit(1)


def main():
    banner = r"""
   ____  _    _           _____ ______ _____  
  / __ \| |  | |   /\    / ____|  ____|  __ \ 
 | |  | | |  | |  /  \  | (___ | |__  | |__) |
 | |  | | |  | | / /\ \  \___ \|  __| |  _  / 
 | |__| | |__| |/ ____ \ ____) | |____| | \ \ 
  \___\_\\____//_/    \_\_____/|______|_|  \_\
                                              
           ADVANCED AI & DOCUMENT INTELLIGENCE
    """
    print(banner)
    print("=" * 60)
    print("[+] QUASER AI Engine is starting...")
    print("[*] Full Web UI:        http://127.0.0.1:8000")
    print("[*] Integration Demo:   http://127.0.0.1:8000/demo.html")
    print("[*] API Documentation:  http://127.0.0.1:8000/docs")
    print("[*] Embeddable Script:  http://127.0.0.1:8000/quaser-widget.js")
    print("=" * 60)
    print("\nPress Ctrl+C to stop the server.\n")

    # Start uvicorn server
    uvicorn.run("backend.app:app", host="127.0.0.1", port=8000, reload=False)


if __name__ == "__main__":
    main()
