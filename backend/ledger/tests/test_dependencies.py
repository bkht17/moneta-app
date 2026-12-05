import tomllib
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[2]


def test_pyproject_and_requirements_list_the_same_packages():
    """Vercel installs from pyproject.toml, Docker and CI from requirements.txt."""
    project = tomllib.loads((BACKEND / "pyproject.toml").read_text())["project"]
    requirements = [
        line.strip()
        for line in (BACKEND / "requirements.txt").read_text().splitlines()
        if line.strip() and not line.startswith("#")
    ]
    assert sorted(project["dependencies"]) == sorted(requirements)
