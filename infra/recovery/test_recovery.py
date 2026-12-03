import os
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from recovery import backup, digest, mirror, publish, quota_policy, restore, run


class RecoveryTests(unittest.TestCase):
    def test_quota_reserve(self):
        self.assertTrue(quota_policy(1000, 800, 100)["permitted"])
        self.assertFalse(quota_policy(1000, 800, 101)["permitted"])
        self.assertFalse(quota_policy(1000, 950, 0)["permitted"])
        with self.assertRaises(ValueError):
            quota_policy(1000, 800, 1, 0)

    def test_unknown_quota_blocks_transfer(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "test"
            p.write_bytes(b"synthetic ciphertext placeholder")
            package = p.rename(p.with_name(digest(p) + ".gpg"))
            with patch("recovery.run", return_value=b'{"total":1000,"used":990,"free":10}') as mocked:
                with self.assertRaises(ValueError):
                    publish(package, "drive:SmartCard_AI_Cloud/09_Backups")
                self.assertEqual(mocked.call_count, 1)

    def test_encrypted_restore_from_secondary(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            keys = root / "keys"
            keys.mkdir(mode=0o700)
            with patch.dict(os.environ, {"GNUPGHOME": str(keys)}):
                run("gpg", "--batch", "--passphrase", "", "--quick-generate-key",
                    "Recovery Test <recovery@example.invalid>", "default", "default", "1d")
                fingerprint = next(l.split(":")[9] for l in run("gpg", "--with-colons", "--list-keys").decode().splitlines() if l.startswith("fpr:"))
                repo = root / "repo"
                repo.mkdir()
                run("git", "-C", str(repo), "init", "-q")
                (repo / "README.md").write_text("synthetic source")
                run("git", "-C", str(repo), "add", "README.md")
                run("git", "-C", str(repo), "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "fixture")
                db = root / "fixture.sqlite"
                with sqlite3.connect(db) as conn:
                    conn.execute("CREATE TABLE fixture (value INTEGER)")
                    conn.execute("INSERT INTO fixture VALUES (42)")
                package = backup(repo, root / "backup", fingerprint, db)
                secondary = root / "secondary"
                secondary.mkdir()
                copy = mirror(package, secondary)
                self.assertEqual(mirror(package, secondary), copy)
                package.unlink()  # only synthetic temporary fixture
                target = root / "restore"
                restore(copy, target)
                self.assertEqual((target / "source/README.md").read_text(), "synthetic source")
                with sqlite3.connect(target / "development.sqlite") as conn:
                    self.assertEqual(conn.execute("SELECT value FROM fixture").fetchall(), [(42,)])
                with self.assertRaises(FileExistsError):
                    restore(copy, target)
                with copy.open("ab") as stream:
                    stream.write(b"tamper")
                with self.assertRaises(ValueError):
                    restore(copy, root / "tampered")
                self.assertFalse((root / "tampered").exists())


if __name__ == "__main__":
    unittest.main()
