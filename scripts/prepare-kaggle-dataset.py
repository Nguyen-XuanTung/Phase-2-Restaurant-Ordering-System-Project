#!/usr/bin/env python3
"""Package the three frozen Kaggle versions alongside the cache-only V4."""

from __future__ import annotations

import hashlib
import io
import json
import os
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

REPO_ROOT = Path(__file__).resolve().parents[1]
DATASET_DIR = REPO_ROOT / "kaggle" / "dataset-v4"
PHASE1_REF = "p1-frozen-for-phase2"
PHASE2_REF = "5144de102efa6169e7ea0f36109f7b7796d0b43d"
V3_REF = "p2-v3-cache-cart"
V4_JAR = "application-cache-only.jar"


def maven_command(project_dir: Path, *goals: str) -> tuple[list[str], dict[str, str]]:
    env = os.environ.copy()
    env["MAVEN_BASEDIR"] = "."
    if os.name == "nt":
        for jdk in Path(r"C:\Program Files\Java").glob("jdk-21*"):
            if (jdk / "bin/javac.exe").is_file():
                env["JAVA_HOME"] = str(jdk)
                break
    wrapper = project_dir / ("mvnw.cmd" if os.name == "nt" else "mvnw")
    if os.name != "nt":
        wrapper.chmod(wrapper.stat().st_mode | 0o111)
    cmd = [str(wrapper), "-B", *goals]
    return cmd, env


def build_optimized_jar() -> Path:
    jar_path = REPO_ROOT / "target" / "application.jar"
    cmd, env = maven_command(REPO_ROOT, "-DskipTests", "clean", "package")
    subprocess.run(cmd, cwd=REPO_ROOT, env=env, check=True)
    if not jar_path.is_file():
        raise FileNotFoundError(f"Expected Phase 2 JAR missing: {jar_path}")
    return jar_path


def build_frozen_jar(ref: str, dest_jar: Path) -> None:
    archive_bytes = subprocess.check_output(
        ["git", "-C", str(REPO_ROOT), "archive", "--format=tar", ref],
    )
    with tempfile.TemporaryDirectory(prefix="byteme-frozen-build-") as tmp:
        tmp_dir = Path(tmp)
        with tarfile.open(fileobj=io.BytesIO(archive_bytes), mode="r:") as tar:
            tar.extractall(tmp_dir, filter="data")
        cmd, env = maven_command(tmp_dir, "-DskipTests", "package")
        subprocess.run(cmd, cwd=tmp_dir, env=env, check=True)
        built_jar = tmp_dir / "target" / "application.jar"
        if not built_jar.is_file():
            raise FileNotFoundError(f"Expected JAR missing for {ref}: {built_jar}")
        shutil.copy2(built_jar, dest_jar)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    DATASET_DIR.mkdir(parents=True, exist_ok=True)
    bench_dest = DATASET_DIR / "benchmarks"
    bench_dest.mkdir(parents=True, exist_ok=True)

    historical = REPO_ROOT / "kaggle/results/v1-v2-v3-2026-12-14/kaggle_environment_manifest.json"
    hashes = json.loads(historical.read_text(encoding="utf-8"))["artifact_sha256"]
    sources = {}
    frozen = {
        "application-phase1.jar": PHASE1_REF,
        "application-phase2.jar": PHASE2_REF,
        "application-optimized.jar": V3_REF,
    }
    for name, ref in frozen.items():
        dest = DATASET_DIR / name
        for folder in [REPO_ROOT / "kaggle/dataset-v3", REPO_ROOT / ".local/frozen-5144de1",
                       REPO_ROOT / "kaggle/dataset", DATASET_DIR]:
            source = folder / name
            if source.is_file() and sha256_file(source) == hashes[name]:
                if source != dest:
                    shutil.copy2(source, dest)
                sources[name] = {"origin": "Kaggle 2026-12-14", "source_ref": ref}
                break
        else:
            build_frozen_jar(ref, dest)
            sources[name] = {"origin": "rebuilt", "source_ref": ref}
    shutil.copy2(build_optimized_jar(), DATASET_DIR / V4_JAR)
    sources[V4_JAR] = {
        "origin": "working tree",
        "head": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=REPO_ROOT, text=True).strip(),
        "dirty": bool(subprocess.check_output(["git", "status", "--porcelain", "--", "src/main", "pom.xml"], cwd=REPO_ROOT)),
    }
    if len({sha256_file(DATASET_DIR / name) for name in sources}) != len(sources):
        raise ValueError("V1, V2, V3 and V4 must be different JARs")
    (DATASET_DIR / "builds.json").write_text(json.dumps(sources, indent=2), encoding="utf-8")

    shutil.copy2(REPO_ROOT / "src" / "main" / "resources" / "db" / "schema.sql", DATASET_DIR / "schema.sql")
    shutil.copy2(REPO_ROOT / "src" / "main" / "resources" / "db" / "seed.sql", DATASET_DIR / "seed.sql")
    shutil.copy2(REPO_ROOT / "scripts" / "reset-db.sql", DATASET_DIR / "reset-db.sql")

    for js_file in sorted((REPO_ROOT / "kaggle" / "script" / "benchmarks").glob("*.js")):
        shutil.copy2(js_file, bench_dest / js_file.name)

    files = [*sources, "builds.json", "schema.sql", "seed.sql", "reset-db.sql"]
    files.extend("benchmarks/" + p.name for p in sorted((REPO_ROOT / "kaggle/script/benchmarks").glob("*.js")))
    checksum_lines = [f"{sha256_file(DATASET_DIR / rel)}  {rel}" for rel in files]
    (DATASET_DIR / "SHA256SUMS.txt").write_text("\n".join(checksum_lines) + "\n", encoding="utf-8")

    with ZipFile(DATASET_DIR.parent / "byteme-v1-v2-v3-v4.zip", "w", ZIP_DEFLATED) as archive:
        for rel in files + ["SHA256SUMS.txt"]:
            archive.write(DATASET_DIR / rel, rel)
    print("Prepared Kaggle dataset in:", DATASET_DIR)
    for line in checksum_lines:
        print(" ", line)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
