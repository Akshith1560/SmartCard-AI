import 'package:flutter/material.dart';

/// Shared SmartCard AI Apple HIG design tokens aligned with Next.js CSS variables & Tailwind config.
class SmartCardTheme {
  // Cupertino / Apple HIG Primary & System Accent Palette
  static const Color primaryIndigo = Color(0xFF0071E3);       // Cupertino Blue (Light)
  static const Color primaryDarkIndigo = Color(0xFF0A84FF);   // System Blue (Dark)
  static const Color systemIndigo = Color(0xFF5856D6);
  static const Color accentEmerald = Color(0xFF1B9E3E);       // Accessible Green (Light)
  static const Color accentGreenDark = Color(0xFF30D158);     // System Green (Dark)
  static const Color warningAmber = Color(0xFFC96A00);
  static const Color dangerRed = Color(0xFFD70015);

  // System Grouped Backgrounds (Light #F2F2F7 / #FFFFFF, Dark OLED #0B0B0D / #1C1C1E)
  static const Color lightBackground = Color(0xFFF2F2F7);
  static const Color lightCard = Color(0xFFFFFFFF);
  static const Color darkBackground = Color(0xFF0B0B0D);
  static const Color darkCard = Color(0xFF1C1C1E);
  static const Color darkCardElevated = Color(0xFF2C2C2E);

  // Soft off-white labels in Dark Mode to avoid harsh #FFFFFF halation
  static const Color lightLabel = Color(0xFF1D1D1F);
  static const Color darkLabel = Color(0xFFF5F5F7);

  static ThemeData light() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: ColorScheme.fromSeed(
        seedColor: primaryIndigo,
        primary: primaryIndigo,
        secondary: accentEmerald,
        surface: lightCard,
        brightness: Brightness.light,
      ).copyWith(
        onSurface: lightLabel,
      ),
      scaffoldBackgroundColor: lightBackground,
      appBarTheme: const AppBarTheme(
        backgroundColor: Color(0xCCFFFFFF),
        foregroundColor: lightLabel,
        elevation: 0,
        scrolledUnderElevation: 0,
      ),
      cardTheme: CardThemeData(
        color: lightCard,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: const Color(0xFF3C3C43).withValues(alpha: 0.12)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: const Color(0xFF3C3C43).withValues(alpha: 0.16)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: const Color(0xFF3C3C43).withValues(alpha: 0.16)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: primaryIndigo, width: 1.5),
        ),
        filled: true,
        fillColor: lightCard,
      ),
    );
  }

  static ThemeData dark() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: ColorScheme.fromSeed(
        seedColor: primaryDarkIndigo,
        primary: primaryDarkIndigo,
        secondary: accentGreenDark,
        surface: darkCard,
        brightness: Brightness.dark,
      ).copyWith(
        onSurface: darkLabel,
      ),
      scaffoldBackgroundColor: darkBackground,
      appBarTheme: const AppBarTheme(
        backgroundColor: Color(0xCC1C1C1E),
        foregroundColor: darkLabel,
        elevation: 0,
        scrolledUnderElevation: 0,
      ),
      cardTheme: CardThemeData(
        color: darkCard,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: const Color(0xFF545458).withValues(alpha: 0.42)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: const Color(0xFF545458).withValues(alpha: 0.42)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: const Color(0xFF545458).withValues(alpha: 0.42)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: primaryDarkIndigo, width: 1.5),
        ),
        filled: true,
        fillColor: darkCardElevated,
      ),
    );
  }
}
