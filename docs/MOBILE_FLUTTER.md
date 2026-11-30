# SmartCard AI — Multi-Platform Mobile Architecture (Flutter: Android & iOS)

> **Location:** [`mobile/`](../mobile/) · **Pattern:** Official Flutter MVVM + Repository layered architecture

---

## 1. Structure & Parity

- `lib/ui/core/theme/smartcard_theme.dart` — Shared design tokens matching web Tailwind config (`#6366F1` primary indigo, `#10B981` emerald accent, `#0F0F10` dark surface, tabular numerals)
- `lib/domain/models/payment_models.dart` — Immutable models (`RecommendationOption`, `MaskedWalletMethod`, `OfferItem`)
- `lib/data/services/smartcard_api_client.dart` — Typed FastAPI client supporting `/api/v1/recommendations/query`, `/payment-methods`, `/offers`, and `/ecosystem-ai/sync/checkpoint`
- `lib/data/repositories/payment_repository.dart` — Transparently surfaces offline fallback preview when backend is unreachable
- `lib/ui/features/{analyse,wallet,offers}` — Complete views and `ChangeNotifier` ViewModels

## 2. Platform Build Requirements (Honest Status)

| Platform | Toolchain Status on Host | Build Notes |
|---|---|---|
| **Android** | Android SDK & `adb.exe` installed on Windows | Install Flutter SDK (`flutter.dev`) and run `flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8000` |
| **iOS** | Source code (`lib/`) is cross-platform ready | Native `.ipa` / Xcode Simulator builds require **macOS + Xcode** (or macOS CI runners such as GitHub Actions `macos-latest` or Codemagic) |
