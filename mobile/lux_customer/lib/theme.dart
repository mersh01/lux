import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Matches `src/app/globals.css` Lux tokens (mobile / dark web look).
class LuxColors {
  // Dark theme (html.dark)
  static const bg = Color(0xFF161412);
  static const surface = Color(0xFF1F1C19);
  static const surfaceMuted = Color(0xFF2A2622);
  static const ink = Color(0xFFF3EDE4);
  static const muted = Color(0xFFA39B92);
  static const line = Color(0xFF3A342E);
  static const primary = Color(0xFFD4AF37);
  static const primaryHover = Color(0xFFE3C25C);
  static const primarySoft = Color(0xFF2A2418);
  static const primaryInk = Color(0xFF161412);
  static const star = Color(0xFFD4AF37);
  static const badge = Color(0xFFF04438);
  static const accent = Color(0xFF8AA392);
  static const header = Color(0xFF12100E);
  static const headerInk = Color(0xFFF3EDE4);
  static const nav = Color(0xFF12100E);
  static const radiusMd = 12.0;
  static const radiusLg = 16.0;
}

class LuxTheme {
  static ThemeData dark() {
    final text = GoogleFonts.plusJakartaSansTextTheme(
      ThemeData(brightness: Brightness.dark).textTheme,
    ).apply(bodyColor: LuxColors.ink, displayColor: LuxColors.ink);

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: LuxColors.bg,
      colorScheme: const ColorScheme.dark(
        primary: LuxColors.primary,
        onPrimary: LuxColors.primaryInk,
        secondary: LuxColors.accent,
        surface: LuxColors.surface,
        onSurface: LuxColors.ink,
        error: LuxColors.badge,
      ),
      textTheme: text,
      appBarTheme: AppBarTheme(
        backgroundColor: LuxColors.header,
        foregroundColor: LuxColors.headerInk,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: GoogleFonts.plusJakartaSans(
          color: LuxColors.headerInk,
          fontSize: 16,
          fontWeight: FontWeight.w600,
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: LuxColors.primary,
          foregroundColor: LuxColors.primaryInk,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          ),
          textStyle: GoogleFonts.plusJakartaSans(fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: LuxColors.ink,
          side: const BorderSide(color: LuxColors.line),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: LuxColors.surface,
        hintStyle: const TextStyle(color: LuxColors.muted),
        labelStyle: const TextStyle(color: LuxColors.muted),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          borderSide: const BorderSide(color: LuxColors.line),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          borderSide: const BorderSide(color: LuxColors.line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          borderSide: const BorderSide(color: LuxColors.primary, width: 1.5),
        ),
      ),
      cardTheme: CardThemeData(
        color: LuxColors.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusLg),
          side: const BorderSide(color: LuxColors.line),
        ),
      ),
      dividerColor: LuxColors.line,
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: LuxColors.surface.withValues(alpha: 0.95),
        indicatorColor: Colors.transparent,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final active = states.contains(WidgetState.selected);
          return GoogleFonts.plusJakartaSans(
            fontSize: 11,
            fontWeight: FontWeight.w500,
            color: active ? LuxColors.primary : LuxColors.muted,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final active = states.contains(WidgetState.selected);
          return IconThemeData(
            size: 22,
            color: active ? LuxColors.primary : LuxColors.muted,
          );
        }),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: LuxColors.surfaceMuted,
        contentTextStyle: GoogleFonts.plusJakartaSans(color: LuxColors.ink),
      ),
    );
  }
}
