# SmartCard AI — Flutter Mobile App (Android & iOS)

> **Architecture:** Follows official Flutter MVVM + Repository layered architecture (`lib/data`, `lib/domain`, `lib/ui`).

## Platform Compatibility & Build Honest Status

| Target | Local Host Capability | Notes |
|---|---|---|
| **Android (`.apk` / `.aab`)** | Android SDK & `adb.exe` already present on Windows (`C:\Users\panen\AppData\Local\Android\Sdk`) | Install Flutter SDK (`flutter.dev`) and run `flutter pub get && flutter run` against your device/emulator |
| **iOS (`.ipa`)** | Shared Dart codebase ready (`lib/`) | **Requires macOS + Xcode** (or macOS cloud CI runner such as GitHub Actions `macos-latest` / Codemagic) to compile/sign native iOS binaries |

## API Connection & Privacy Rules

- Configure backend endpoint via compile-time define:
  ```bash
  flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8000
  ```
- **Zero Sensitive Card Data:** Models only store masked `last4`, issuer name, network, and card product ID. Never collects CVV, PIN, OTP, or full 16-digit PAN.
- Supports Cross-Platform Sync Checkpoints (`POST /api/v1/ecosystem-ai/sync/checkpoint`) across `WEB`, `ANDROID`, and `IOS`.
