import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Matches `src/app/globals.css` Lux tokens. Runtime getters follow [isDark].
class LuxColors {
  static bool isDark = true;

  static const _darkBg = Color(0xFF161412);
  static const _darkSurface = Color(0xFF1F1C19);
  static const _darkSurfaceMuted = Color(0xFF2A2622);
  static const _darkInk = Color(0xFFF3EDE4);
  static const _darkMuted = Color(0xFFA39B92);
  static const _darkLine = Color(0xFF3A342E);
  static const _darkPrimary = Color(0xFFD4AF37);
  static const _darkPrimaryHover = Color(0xFFE3C25C);
  static const _darkPrimarySoft = Color(0xFF2A2418);
  static const _darkPrimaryInk = Color(0xFF161412);
  static const _darkHeader = Color(0xFF12100E);
  static const _darkHeaderInk = Color(0xFFF3EDE4);
  static const _darkAccent = Color(0xFF8AA392);

  static const _lightBg = Color(0xFFF6F3EE);
  static const _lightSurface = Color(0xFFFFFCF8);
  static const _lightSurfaceMuted = Color(0xFFEFEAE2);
  static const _lightInk = Color(0xFF1C1917);
  static const _lightMuted = Color(0xFF6B6560);
  static const _lightLine = Color(0xFFE4DED4);
  static const _lightPrimary = Color(0xFFB8860B);
  static const _lightPrimaryHover = Color(0xFF9A7010);
  static const _lightPrimarySoft = Color(0xFFF4EBD4);
  static const _lightPrimaryInk = Color(0xFF1C1917);
  static const _lightHeader = Color(0xFF1C1917);
  static const _lightHeaderInk = Color(0xFFF6F3EE);
  static const _lightAccent = Color(0xFF3D5A4C);

  static Color get bg => isDark ? _darkBg : _lightBg;
  static Color get surface => isDark ? _darkSurface : _lightSurface;
  static Color get surfaceMuted => isDark ? _darkSurfaceMuted : _lightSurfaceMuted;
  static Color get ink => isDark ? _darkInk : _lightInk;
  static Color get muted => isDark ? _darkMuted : _lightMuted;
  static Color get line => isDark ? _darkLine : _lightLine;
  static Color get primary => isDark ? _darkPrimary : _lightPrimary;
  static Color get primaryHover => isDark ? _darkPrimaryHover : _lightPrimaryHover;
  static Color get primarySoft => isDark ? _darkPrimarySoft : _lightPrimarySoft;
  static Color get primaryInk => isDark ? _darkPrimaryInk : _lightPrimaryInk;
  static Color get star => primary;
  static const badge = Color(0xFFF04438);
  static Color get accent => isDark ? _darkAccent : _lightAccent;
  static Color get header => isDark ? _darkHeader : _lightHeader;
  static Color get headerInk => isDark ? _darkHeaderInk : _lightHeaderInk;
  static Color get nav => header;
  static const radiusMd = 12.0;
  static const radiusLg = 16.0;

  static void apply(bool dark) => isDark = dark;

  static _Palette _palette(bool dark) => dark
      ? const _Palette(
          bg: _darkBg,
          surface: _darkSurface,
          surfaceMuted: _darkSurfaceMuted,
          ink: _darkInk,
          muted: _darkMuted,
          line: _darkLine,
          primary: _darkPrimary,
          primaryInk: _darkPrimaryInk,
          header: _darkHeader,
          headerInk: _darkHeaderInk,
          accent: _darkAccent,
        )
      : const _Palette(
          bg: _lightBg,
          surface: _lightSurface,
          surfaceMuted: _lightSurfaceMuted,
          ink: _lightInk,
          muted: _lightMuted,
          line: _lightLine,
          primary: _lightPrimary,
          primaryInk: _lightPrimaryInk,
          header: _lightHeader,
          headerInk: _lightHeaderInk,
          accent: _lightAccent,
        );
}

class _Palette {
  const _Palette({
    required this.bg,
    required this.surface,
    required this.surfaceMuted,
    required this.ink,
    required this.muted,
    required this.line,
    required this.primary,
    required this.primaryInk,
    required this.header,
    required this.headerInk,
    required this.accent,
  });

  final Color bg;
  final Color surface;
  final Color surfaceMuted;
  final Color ink;
  final Color muted;
  final Color line;
  final Color primary;
  final Color primaryInk;
  final Color header;
  final Color headerInk;
  final Color accent;
}

class LuxTheme {
  static ThemeData of({required bool dark}) {
    final c = LuxColors._palette(dark);
    final brightness = dark ? Brightness.dark : Brightness.light;
    final text = GoogleFonts.plusJakartaSansTextTheme(
      ThemeData(brightness: brightness).textTheme,
    ).apply(bodyColor: c.ink, displayColor: c.ink);

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: c.bg,
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: c.primary,
        onPrimary: c.primaryInk,
        secondary: c.accent,
        onSecondary: c.headerInk,
        surface: c.surface,
        onSurface: c.ink,
        error: LuxColors.badge,
        onError: Colors.white,
      ),
      textTheme: text,
      appBarTheme: AppBarTheme(
        backgroundColor: c.header,
        foregroundColor: c.headerInk,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: GoogleFonts.plusJakartaSans(
          color: c.headerInk,
          fontSize: 16,
          fontWeight: FontWeight.w600,
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: c.primary,
          foregroundColor: c.primaryInk,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          ),
          textStyle: GoogleFonts.plusJakartaSans(fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: c.ink,
          side: BorderSide(color: c.line),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: c.surface,
        hintStyle: TextStyle(color: c.muted),
        labelStyle: TextStyle(color: c.muted),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          borderSide: BorderSide(color: c.line),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          borderSide: BorderSide(color: c.line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          borderSide: BorderSide(color: c.primary, width: 1.5),
        ),
      ),
      cardTheme: CardThemeData(
        color: c.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusLg),
          side: BorderSide(color: c.line),
        ),
      ),
      dividerColor: c.line,
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((s) {
          return s.contains(WidgetState.selected) ? c.primary : c.muted;
        }),
        trackColor: WidgetStateProperty.resolveWith((s) {
          return s.contains(WidgetState.selected)
              ? c.primary.withValues(alpha: 0.35)
              : c.line;
        }),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: c.surfaceMuted,
        contentTextStyle: GoogleFonts.plusJakartaSans(color: c.ink),
      ),
    );
  }

  static ThemeData dark() => of(dark: true);
  static ThemeData light() => of(dark: false);
}
