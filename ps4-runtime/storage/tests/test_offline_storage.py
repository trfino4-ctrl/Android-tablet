import hashlib
import os
import subprocess
from pathlib import Path
import shutil
import tempfile
import unittest

REPO = Path(__file__).resolve().parents[3]
STORAGE = REPO / "ps4-runtime" / "storage"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


class OfflineStorageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.assets = self.root / "pkg-assets"
        self.install = self.root / "user" / "app" / "apex-tablet"
        self.fake_bin = self.root / "fake-bin"
        self.assets.mkdir()
        self.fake_bin.mkdir()

        payloads = {
            "system.sfs": b"test-system-image",
            "apex-tablet.apk": b"test-apex-launcher",
            "boot/bzImage": b"test-kernel",
            "boot/initramfs.cpio.xz": b"test-initramfs",
        }
        for rel, data in payloads.items():
            target = self.assets / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)

        entries = [
            f"{sha256(self.assets / rel)}  {rel}"
            for rel in payloads
        ]
        (self.assets / "SHA256SUMS").write_text("\n".join(entries) + "\n")

        self.mke2fs_log = self.root / "mke2fs.log"
        fake_mke2fs = self.fake_bin / "mke2fs"
        fake_mke2fs.write_text(
            "#!/bin/sh\n"
            f"echo called >> '{self.mke2fs_log}'\n"
            "for last do :; done\n"
            "printf 'APEXEXT4' | dd of=\"$last\" bs=1 conv=notrunc 2>/dev/null\n"
        )
        fake_e2fsck = self.fake_bin / "e2fsck"
        fake_e2fsck.write_text(
            "#!/bin/sh\n"
            "for last do :; done\n"
            "signature=$(dd if=\"$last\" bs=1 count=8 2>/dev/null)\n"
            "[ \"$signature\" = \"APEXEXT4\" ]\n"
        )
        fake_mke2fs.chmod(0o755)
        fake_e2fsck.chmod(0o755)

        self.env = os.environ.copy()
        self.env.update({
            "PATH": str(self.fake_bin) + os.pathsep + os.environ.get("PATH", ""),
            "APEX_STORAGE_MOUNTED": "1",
            "APEX_PKG_ASSETS": str(self.assets),
            "APEX_INSTALL_ROOT": str(self.install),
            "APEX_TEST_MODE": "1",
            "APEX_DATA_SIZE_MIB": "64",
            "APEX_MIN_FREE_MIB": "1",
        })

    def tearDown(self):
        self.temp.cleanup()

    def run_script(self, name, env=None):
        import subprocess
        return subprocess.run(
            ["/bin/sh", str(STORAGE / name)],
            env=env or self.env,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            check=False,
        )

    def install_payload(self):
        result = self.run_script("install-payload.sh")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertTrue((self.install / ".payload-ready").is_file())

    def test_payload_is_copied_and_second_run_skips_it(self):
        first = self.run_script("install-payload.sh")
        self.assertEqual(first.returncode, 0, first.stdout)
        rels = ["system.sfs", "apex-tablet.apk", "boot/bzImage", "boot/initramfs.cpio.xz"]
        for rel in rels:
            self.assertEqual((self.install / rel).read_bytes(), (self.assets / rel).read_bytes())
            self.assertTrue((self.install / (rel + ".verified")).is_file())

        before = {rel: (self.install / rel).stat().st_mtime_ns for rel in rels}
        second = self.run_script("install-payload.sh")
        self.assertEqual(second.returncode, 0, second.stdout)
        self.assertIn("Already installed; skipping system.sfs", second.stdout)
        after = {rel: (self.install / rel).stat().st_mtime_ns for rel in rels}
        self.assertEqual(before, after)

    def test_verified_payload_update_replaces_old_system_atomically(self):
        first = self.run_script("install-payload.sh")
        self.assertEqual(first.returncode, 0, first.stdout)

        updated = self.assets / "system.sfs"
        updated.write_bytes(b"updated-system-image")
        entries = [
            f"{sha256(self.assets / rel)}  {rel}"
            for rel in [
                "system.sfs",
                "apex-tablet.apk",
                "boot/bzImage",
                "boot/initramfs.cpio.xz",
            ]
        ]
        (self.assets / "SHA256SUMS").write_text("\n".join(entries) + "\n")

        second = self.run_script("install-payload.sh")
        self.assertEqual(second.returncode, 0, second.stdout)
        self.assertEqual((self.install / "system.sfs").read_bytes(), b"updated-system-image")
        self.assertFalse((self.install / "system.sfs.apex-previous").exists())
        self.assertTrue((self.install / ".payload-ready").is_file())

    def test_userdata_is_created_once_and_reused(self):
        self.install_payload()
        first = self.run_script("ensure-userdata.sh")
        self.assertEqual(first.returncode, 0, first.stdout)
        image = self.install / "data.img"
        marker = self.install / ".userdata-ready"
        self.assertTrue(image.is_file())
        self.assertEqual(image.stat().st_size, 64 * 1024 * 1024)
        self.assertTrue(marker.is_file())
        self.assertEqual(self.mke2fs_log.read_text().count("called"), 1)

        second = self.run_script("ensure-userdata.sh")
        self.assertEqual(second.returncode, 0, second.stdout)
        self.assertIn("already exists; keeping it unchanged", second.stdout)
        self.assertEqual(self.mke2fs_log.read_text().count("called"), 1)

    def test_existing_unverified_userdata_is_checked_not_reformatted(self):
        self.install_payload()
        image = self.install / "data.img"
        image.parent.mkdir(parents=True, exist_ok=True)
        with image.open("wb") as stream:
            stream.truncate(64 * 1024 * 1024)
            stream.write(b"APEXEXT4")
        before = image.stat().st_size
        result = self.run_script("ensure-userdata.sh")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(image.stat().st_size, before)
        self.assertTrue((self.install / ".userdata-ready").is_file())
        self.assertFalse(self.mke2fs_log.exists())

    def test_corrupt_existing_userdata_is_preserved(self):
        self.install_payload()
        image = self.install / "data.img"
        image.parent.mkdir(parents=True, exist_ok=True)
        with image.open("wb") as stream:
            stream.truncate(64 * 1024 * 1024)
            stream.write(b"NOTEXT4!")
        before = image.read_bytes()[:8]
        result = self.run_script("ensure-userdata.sh")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("was preserved", result.stdout)
        self.assertEqual(image.read_bytes()[:8], before)
        self.assertFalse(self.mke2fs_log.exists())

    def test_real_ext4_userdata_format_has_required_quota_features(self):
        if not all(shutil.which(name) for name in ["truncate", "mke2fs", "e2fsck", "dumpe2fs"]):
            self.skipTest("e2fsprogs is not installed")
        self.install_payload()
        env = self.env.copy()
        env["PATH"] = os.environ.get("PATH", "")
        result = self.run_script("ensure-userdata.sh", env)
        self.assertEqual(result.returncode, 0, result.stdout)

        image = self.install / "data.img"
        details = subprocess.run(
            ["dumpe2fs", "-h", str(image)],
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            check=False,
        )
        self.assertEqual(details.returncode, 0, details.stdout)
        self.assertIn("Filesystem features:", details.stdout)
        self.assertIn("quota", details.stdout)
        self.assertIn("project", details.stdout)

    def test_creation_requires_confirmed_ps4_storage_mount(self):
        self.install_payload()
        env = self.env.copy()
        env["APEX_STORAGE_MOUNTED"] = "0"
        result = self.run_script("ensure-userdata.sh", env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("not confirmed mounted", result.stdout)
        self.assertFalse((self.install / "data.img").exists())

    def test_valid_interrupted_image_is_recovered_without_reformat(self):
        self.install_payload()
        image = self.install / "data.img.new"
        with image.open("wb") as stream:
            stream.truncate(64 * 1024 * 1024)
            stream.write(b"APEXEXT4")
        result = self.run_script("ensure-userdata.sh")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertTrue((self.install / "data.img").is_file())
        self.assertFalse(image.exists())
        self.assertFalse(self.mke2fs_log.exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
