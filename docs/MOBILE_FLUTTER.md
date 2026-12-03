# SmartCard AI — Multi-Platform Mobile Architecture (Flutter: Android & iOS)

> **Location:** [`mobile/`](../mobile/) · **Canonical Code State:** GitHub `feature/wallet-liquid-glass` (`39d3635`) & `feature/smartcard-liquid-glass-reconstruction` (`3692820`)  
> **Reconciled:** 2026-12-03 *(Consolidates [`mobile/README.md`](../mobile/README.md) with PR #4 glass widget & theme token updates)*

---

## 1. Architecture & Shared Parity (`mobile/lib/`)

SmartCard AI's mobile companion uses Flutter's recommended **MVVM + Repository** architecture:
- **`lib/ui/core/theme/smartcard_theme.dart`:** Apple HIG light (`#0071E3` Cupertino Blue, `#1B9E3E` accessible green, `#F2F2F7` canvas, `#1D1D1F` label) and dark (`#0A84FF` systemBlue, `#30D158` systemGreen, `#0B0B0D` OLED background, `#1C1C1E` surface, `#F5F5F7` soft off-white text) tokens matching Next.js `globals.css` & `tailwind.config.ts`.
- **`lib/ui/core/widgets/smartcard_glass_surface.dart`** *(added on GitHub `feature/smartcard-liquid-glass-reconstruction` `3692820` / `feature/wallet-liquid-glass` `39d3635`; absent on `Nov 30` local mirror)*: Provides `BackdropFilter(ImageFilter.blur)` layered with a directional specular radial highlight overlay matching web Liquid Glass materials.
- **`lib/domain/models/payment_models.dart`:** Immutable domain models (`RecommendationOption`, `MaskedWalletMethod`, `OfferItem`) enforcing `last4`-only card representation (zero CVV/PIN/OTP/PAN).
- **`lib/data/services/smartcard_api_client.dart`:** Typed client calling `/api/v1/recommendations/query`, `/payment-methods`, `/offers`, and `/ecosystem-ai/sync/checkpoint` (`ANDROID` / `IOS` platforms).
- **`lib/data/repositories/payment_repository.dart`:** Surfaces explicit offline preview notice when the FastAPI backend is unreachable rather than faking verified live figures.
- **`lib/ui/features/{analyse,wallet,offers}/`:** Complete reactive views paired with `ChangeNotifier` ViewModels and unit tests in `mobile/test/payment_models_test.dart`.

---

## 2. Platform Build & Testing Status (Honest Verification)

| Platform | Verified Host Capabilities | Requirements to Compile & Run Tests |
|---|---|---|
| **Android (`.apk`/`.aab`)** | Windows host has Android SDK & `adb.exe`; **Flutter & Dart CLI absent from host PATH** | Install Flutter SDK (`flutter.dev`) -> `cd mobile && flutter test && flutter run --dart-define=API_BASE_URL=https://backend-production-2a4c75aa.up.railway.app` |
| **iOS (`.ipa`)** | Shared Dart codebase & iOS layout tokens ready (`lib/`) | **Requires macOS + Xcode** (or macOS CI runner `macos-latest` / Codemagic); native builds have **not** been executed on the Windows/WSL2 host |
