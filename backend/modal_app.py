"""Deploy from the backend folder: python -m modal deploy modal_app.py."""
from pathlib import Path
import sys
import modal

BASE_DIR = Path(__file__).resolve().parent

image = (
    modal.Image.debian_slim(python_version="3.13")
    .apt_install("libgl1", "libglib2.0-0")
    .pip_install("torch", "torchvision", index_url="https://download.pytorch.org/whl/cpu")
    .pip_install_from_requirements(str(BASE_DIR / "requirements.txt"))
    .add_local_file(str(BASE_DIR / "main.py"), "/opt/orangesort/main.py")
    .add_local_file(str(BASE_DIR / "models" / "best_v3.pt"), "/opt/orangesort/models/best_v3.pt")
)

app = modal.App("orangesort-ai")

@app.function(
    image=image,
    secrets=[modal.Secret.from_name("orangesort-config")],
    cpu=1.0,
    memory=2048,
    min_containers=0,
    max_containers=1,
    scaledown_window=15,
    timeout=120,
    include_source=True,
)
@modal.asgi_app()
def web():
    sys.path.insert(0, "/opt/orangesort")
    from main import app as fastapi_app
    return fastapi_app
