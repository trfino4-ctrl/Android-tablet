# Official LineageOS 20 source initialization

**Target:** Android 13 / API 33 · LineageOS 20.0 · x86_64 · PS4 Slim CUH-2016 / 11.50

## Official source

- Manifest repository: https://github.com/LineageOS/android
- Manifest branch: `lineage-20.0`
- Android base tag in the manifest checked on 2026-12-25: `android-13.0.0_r75`
- Manifest commit observed during the check: `94db818db9400ddc7e53ae20f2247278d89c259a`

The manifest can be initialized with:

```sh
repo init -u https://github.com/LineageOS/android.git -b lineage-20.0 --git-lfs
```

This command initializes the official source manifest. A full `repo sync` downloads many independent Android repositories and is intentionally not run by the lightweight CI preflight.

## What the preflight verifies

The workflow `.github/workflows/lineage20-source-preflight.yml`:

1. Initializes the official `lineage-20.0` manifest.
2. Records the exact manifest commit used by the run.
3. Confirms the manifest selects the LineageOS 20 branch and Android 13 base tag.
4. Confirms the generic x86_64 source project is listed.
5. Checks whether the official basic x86_64 PC device tree has a matching `lineage-20.0` branch and records published branches.
6. Uploads a small source-audit artifact containing the manifest and report.

It does not build Android, create a system image, or create a PKG.

## Why this is not installable yet

The official generic x86_64 project is not a PS4-specific device tree. The official basic x86_64 PC device tree currently has no LineageOS 20 branch and documents a conventional PC/GRUB/partition boot path.

The PS4 port still needs its own LineageOS 20 product/device configuration, init and vendor integration, graphics and hardware support, and a validated boot path. The current kernel validation output is a separate input and is not an Android ROM.

## Data preservation

No PS4 internal storage changes are part of source retrieval or CI. Do not format or repartition the console's internal drive for this work.
