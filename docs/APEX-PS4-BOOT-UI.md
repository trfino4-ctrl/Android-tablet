# APEX Tablet PS4 boot and interface requirements

## Launch / boot stage
- On PKG launch, show an immediate full-screen boot view.
- Do not show an APEX logo, branding, menu, launcher chrome, or extra promotional text.
- The boot view is only for the boot stage; it must transition to the Android interface once the guest is ready.
- Show only genuine boot progress/status. Never fake a completed boot state.

## Running Android stage
- Show the Android screen inside a tab nested within another tab (tab-in-tab navigation).
- Keep the Android guest view as the main content of that nested tab.
- The top-right corner remains empty until its intended indicator/content is explicitly confirmed; do not invent a status widget.

## Offline and persistence
- The boot chain and Android guest must run locally after installation.
- No internet connection is required to start Android.
- Copy immutable payload files only on first install or a verified update.
- Reuse the same persistent userdata image on every subsequent launch.
- Never format/recreate existing user data automatically.

## Implementation boundary
These are accepted UI/product requirements, not proof that the native PS4 launcher or Android guest currently implements them. The PKG launcher, GoldHEN handoff, matching initramfs, Android system image and physical console boot still require implementation and verification.
