"""Independent, encrypted development recovery packages. No live DB access."""
import argparse
import hashlib
import json
import os
import re
import shutil
import sqlite3
import subprocess
import tarfile
import tempfile
from pathlib import Path


def run(*args):
    return subprocess.check_output(args, stderr=subprocess.PIPE)


def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def quota_policy(total, used, size, reserve_percent=10):
    if not all(type(v) is int for v in (total, used, size, reserve_percent)):
        raise ValueError("Quota requires integer byte counts")
    if not (total > 0 and 0 <= used <= total and size >= 0 and 10 <= reserve_percent < 100):
        raise ValueError("Invalid quota or reserve")
    reserve = (total * reserve_percent + 99) // 100
    return {"total": total, "used": used, "free": total - used,
            "reserve": reserve, "permitted": size <= total - used - reserve}


def backup(repo, output, recipient, dev_sqlite=None):
    if not re.fullmatch(r"[A-Fa-f0-9]{40}|[A-Fa-f0-9]{64}", recipient):
        raise ValueError("Use a reviewed GPG recipient fingerprint")
    repo, output = Path(repo).resolve(), Path(output).resolve()
    if repo == output or repo in output.parents:
        raise ValueError("Backup output must be outside the source checkout")
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as temp:
        work = Path(temp)
        commit = run("git", "-C", str(repo), "rev-parse", "HEAD").decode().strip()
        run("git", "-C", str(repo), "bundle", "create", str(work / "source.bundle"), "HEAD")
        files = ["source.bundle"]
        if dev_sqlite is not None:
            with sqlite3.connect(Path(dev_sqlite).resolve().as_uri() + "?mode=ro", uri=True) as src:
                with sqlite3.connect(work / "development.sqlite") as dst:
                    src.backup(dst)
                    if dst.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                        raise ValueError("SQLite integrity check failed")
            files.append("development.sqlite")
        manifest = {"version": 1, "commit": commit, "files": {n: digest(work / n) for n in files}}
        (work / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
        with tarfile.open(work / "package.tar.gz", "w:gz") as archive:
            for name in files + ["manifest.json"]:
                archive.add(work / name, arcname=name, recursive=False)
        encrypted = work / "package.gpg"
        run("gpg", "--batch", "--trust-model", "always", "--auto-key-locate", "local",
            "--recipient", recipient, "--output", str(encrypted), "--encrypt", str(work / "package.tar.gz"))
        target = output / (digest(encrypted) + ".gpg")
        # Atomic publication on the same filesystem; no replacement.
        os.link(encrypted, target)
        return target


def restore(package, destination):
    package, destination = Path(package).resolve(), Path(destination).resolve()
    if package.name != digest(package) + ".gpg":
        raise ValueError("Ciphertext digest does not match package name")
    destination.mkdir(mode=0o700, parents=False, exist_ok=False)
    try:
        with tempfile.TemporaryDirectory(dir=destination) as temp:
            work = Path(temp)
            run("gpg", "--batch", "--output", str(work / "package.tar.gz"), "--decrypt", str(package))
            with tarfile.open(work / "package.tar.gz", "r:gz") as archive:
                members = archive.getmembers()
                names = {m.name for m in members}
                required = {"manifest.json", "source.bundle"}
                if (not required <= names or not names <= required | {"development.sqlite"}
                        or len(names) != len(members) or not all(m.isfile() for m in members)):
                    raise ValueError("Unexpected archive members")
                for member in members:
                    with archive.extractfile(member) as src, (work / member.name).open("xb") as dst:
                        shutil.copyfileobj(src, dst)
            manifest = json.loads((work / "manifest.json").read_text(encoding="utf-8"))
            if manifest["version"] != 1 or set(manifest["files"]) != names - {"manifest.json"}:
                raise ValueError("Invalid recovery manifest")
            for name, checksum in manifest["files"].items():
                if digest(work / name) != checksum:
                    raise ValueError("Payload digest mismatch")
            run("git", "clone", "--no-local", str(work / "source.bundle"), str(destination / "source"))
            if run("git", "-C", str(destination / "source"), "rev-parse", "HEAD").decode().strip() != manifest["commit"]:
                raise ValueError("Restored commit differs from manifest")
            if "development.sqlite" in names:
                with sqlite3.connect((work / "development.sqlite").as_uri() + "?mode=ro", uri=True) as db:
                    if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                        raise ValueError("Restored database failed integrity check")
                shutil.copyfile(work / "development.sqlite", destination / "development.sqlite")
            (destination / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    except BaseException:
        shutil.rmtree(destination)
        raise


def mirror(package, directory):
    package, directory = Path(package).resolve(), Path(directory).resolve()
    if package.name != digest(package) + ".gpg" or directory == package.parent:
        raise ValueError("Select a different recovery destination and valid package")
    if not directory.is_dir():
        raise ValueError("Secondary destination must already exist")
    target = directory / package.name
    if target.exists():
        if target.is_symlink() or digest(target) != digest(package):
            raise ValueError("Existing secondary generation differs")
        return target
    with tempfile.TemporaryDirectory(dir=directory) as temp:
        copy = Path(temp) / package.name
        shutil.copyfile(package, copy)
        if digest(copy) != digest(package):
            raise ValueError("Secondary copy checksum mismatch")
        os.link(copy, target)
    return target


def publish(package, remote, reserve_percent=10):
    package = Path(package).resolve()
    if package.name != digest(package) + ".gpg":
        raise ValueError("Only digest-named encrypted recovery packages are accepted")
    if not re.fullmatch(r"[A-Za-z0-9_-]+:[A-Za-z0-9_ /-]+", remote) or not remote.split(":", 1)[1].strip(" / "):
        raise ValueError("Specify a dedicated, preauthorized rclone folder")
    root = remote.split(":", 1)[0] + ":"
    info = json.loads(run("rclone", "about", root, "--json"))
    policy = quota_policy(info["total"], info["used"], package.stat().st_size, reserve_percent)
    # Account free space can be lower than total minus used on some backends.
    if not policy["permitted"] or info.get("free", -1) < package.stat().st_size + policy["reserve"]:
        raise ValueError("Storage safety reserve would be breached or quota is unknown")
    target = remote.rstrip("/") + "/" + package.name
    run("rclone", "copyto", "--immutable", "--checksum", str(package), target)
    with tempfile.TemporaryDirectory() as temp:
        retrieved = Path(temp) / package.name
        run("rclone", "copyto", target, str(retrieved))
        if digest(retrieved) != digest(package):
            raise ValueError("Remote round-trip checksum mismatch")
    return policy


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    b = sub.add_parser("backup")
    b.add_argument("--repo", required=True)
    b.add_argument("--output", required=True)
    b.add_argument("--recipient", required=True)
    b.add_argument("--dev-sqlite", help="Reviewed synthetic development data only")
    b.add_argument("--reviewed-development-only", action="store_true", required=True)
    r = sub.add_parser("restore")
    r.add_argument("package")
    r.add_argument("destination")
    m = sub.add_parser("mirror")
    m.add_argument("package")
    m.add_argument("directory")
    p = sub.add_parser("publish")
    p.add_argument("package")
    p.add_argument("remote")
    p.add_argument("--reserve-percent", type=int, default=10)
    p.add_argument("--authorized-destination", action="store_true", required=True)
    args = parser.parse_args()
    if args.action == "backup":
        print(backup(args.repo, args.output, args.recipient, args.dev_sqlite))
    elif args.action == "restore":
        restore(args.package, args.destination)
        print("Isolated source and optional development database restored; application tests still required")
    elif args.action == "mirror":
        print(mirror(args.package, args.directory))
    else:
        print(json.dumps(publish(args.package, args.remote, args.reserve_percent)))


if __name__ == "__main__":
    main()
