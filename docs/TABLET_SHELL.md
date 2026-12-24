# Tablet shell: first implementation

## Current scope

The initial shell is an Android application with a HOME intent filter, built for Android 13 / API 33. It forces landscape orientation and provides:

- a tablet-style home page;
- a dynamically discovered app drawer;
- app launching through Android's package manager;
- Wi-Fi/internet and Bluetooth settings-panel entry points;
- a route to the regular Android Settings app;
- keyboard text input and Compose focusable controls for controller navigation.

The app is intended for a 16:9 HDMI display. The PS4 has no integrated touchscreen, so all primary actions must remain reachable by D-pad, X/Enter, Circle/Back, keyboard, and mouse.

## Compatibility evaluator

Compatibility.kt evaluates app requirements against a device profile. It returns one of:

- COMPATIBLE: every checked requirement is satisfied and runtime compatibility is explicitly verified;
- INCOMPATIBLE: a hard requirement is known to fail;
- UNKNOWN: a required capability or real runtime result has not been verified.

Unknown Vulkan support and untested application runtime behavior remain UNKNOWN; they are not treated as compatible.

## Not implemented yet

- Google Play catalog filtering or modifying Play Store install buttons;
- GMS registration, certification, or account sign-in validation;
- APK file picker and install-permission flow;
- file manager, browser, notification shade, or replacement quick-settings panel;
- system-level default launcher integration and recovery on the PS4 image;
- native Vulkan capability probing;
- boot, graphics, network, audio, controller, or suspend testing on PS4 hardware.

## Build locally

From the repository root, a machine with JDK 17, Android SDK platform 35, and Android build tools can run:

    cd android
    gradle testDebugUnitTest
    gradle assembleDebug

GitHub Actions runs the same unit tests and publishes the debug APK as a workflow artifact.
