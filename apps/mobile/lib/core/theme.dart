/// One type scale, one spacing grid and one set of shapes for every screen.
///
/// Type: 12 caption, 13 secondary, 15 body, 17 card title, 20 screen title,
/// 28 figure. Space: multiples of 4, with 20 at the screen edge. Shape: a 16
/// corner and a thin border, no shadows.
library;

import 'package:flutter/material.dart';

abstract final class Aqua {
  static const ink = Color(0xFF0B1F3F);
  static const soft = Color(0xFF4C6078);
  static const line = Color(0xFFDCE9F5);
  static const edge = Color(0xFFB9D3E8);
  static const page = Color(0xFFF1F8FE);

  /// Water blues. [main] is dark enough for white text on it; [bright] is for
  /// shapes only.
  static const deep = Color(0xFF004A8F);
  static const main = Color(0xFF0066C2);
  static const bright = Color(0xFF0083F2);
  static const tint = Color(0xFFDDF0FE);

  /// Behind the name at the top of the first page and the profile. [sky] goes
  /// on from its last colour.
  static const header = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [Color(0xFF005BA8), Color(0xFF0073C6)],
  );
  static const sky = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [Color(0xFF0073C6), Color(0xFF9BD6F8)],
  );

  /// Marks on pictures, not for text.
  static const good = Color(0xFF16A34A);
  static const bad = Color(0xFFDC2626);

  static const goodGround = Color(0xFFE7F4E1);
  static const goodInk = Color(0xFF1F5C14);
  static const warnGround = Color(0xFFFFF0D9);
  static const warnInk = Color(0xFF7A4100);
  static const badGround = Color(0xFFFDEDEB);
  static const badInk = Color(0xFF97231A);
  static const badEdge = Color(0xFFF3C4BF);

  /// Distance from the edge of the screen to its content.
  static const gutter = 20.0;
  static const radius = 16.0;
}

const _corner = BorderRadius.all(Radius.circular(Aqua.radius));
const _shape = RoundedRectangleBorder(borderRadius: _corner);

TextStyle _type(double size, double line, FontWeight weight, [Color? colour]) =>
    TextStyle(
      fontSize: size,
      height: line / size,
      fontWeight: weight,
      color: colour,
      letterSpacing: 0,
    );

ThemeData aquaTheme() {
  final colours =
      ColorScheme.fromSeed(
        seedColor: const Color(0xFF0069C7),
        contrastLevel: 0.5,
      ).copyWith(
        primary: Aqua.main,
        onPrimary: Colors.white,
        surface: Aqua.page,
        onSurface: Aqua.ink,
        onSurfaceVariant: Aqua.soft,
        surfaceContainerLowest: Colors.white,
        surfaceContainerLow: Colors.white,
        surfaceContainer: Colors.white,
        surfaceContainerHigh: Colors.white,
        errorContainer: Aqua.badGround,
        onErrorContainer: Aqua.badInk,
        outline: Aqua.edge,
        outlineVariant: Aqua.line,
      );

  final text = TextTheme(
    headlineMedium: _type(28, 36, FontWeight.w700),
    headlineSmall: _type(22, 30, FontWeight.w600),
    titleLarge: _type(20, 28, FontWeight.w600),
    titleMedium: _type(17, 24, FontWeight.w600),
    titleSmall: _type(13, 19, FontWeight.w600),
    bodyLarge: _type(16, 24, FontWeight.w400),
    bodyMedium: _type(15, 22, FontWeight.w400),
    bodySmall: _type(12, 17, FontWeight.w400, Aqua.soft),
    labelLarge: _type(15, 20, FontWeight.w600),
  );

  OutlineInputBorder field(Color colour, [double width = 1]) =>
      OutlineInputBorder(
        borderRadius: _corner,
        borderSide: BorderSide(color: colour, width: width),
      );

  return ThemeData(
    colorScheme: colours,
    textTheme: text,
    scaffoldBackgroundColor: Aqua.page,
    materialTapTargetSize: MaterialTapTargetSize.padded,
    appBarTheme: AppBarTheme(
      backgroundColor: Aqua.main,
      foregroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      titleTextStyle: _type(20, 28, FontWeight.w600, Colors.white),
    ),
    tabBarTheme: const TabBarThemeData(
      labelColor: Colors.white,
      unselectedLabelColor: Color(0xFFD6EAFF),
      indicatorColor: Colors.white,
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      height: 72,
      indicatorColor: Aqua.tint,
      iconTheme: WidgetStateProperty.resolveWith(
        (states) => IconThemeData(
          color: states.contains(WidgetState.selected) ? Aqua.main : Aqua.soft,
        ),
      ),
      labelTextStyle: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.selected)
            ? _type(12, 16, FontWeight.w700, Aqua.main)
            : _type(12, 16, FontWeight.w500, Aqua.soft),
      ),
    ),
    cardTheme: const CardThemeData(
      color: Colors.white,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      margin: EdgeInsets.symmetric(vertical: 4),
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: _corner,
        side: BorderSide(color: Aqua.line),
      ),
    ),
    dividerTheme: const DividerThemeData(color: Aqua.line, thickness: 1),
    listTileTheme: ListTileThemeData(
      titleTextStyle: _type(15, 22, FontWeight.w500, Aqua.ink),
      subtitleTextStyle: _type(13, 19, FontWeight.w400, Aqua.soft),
      minVerticalPadding: 12,
    ),
    // Large buttons for wet fingers.
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(52),
        shape: _shape,
        textStyle: text.labelLarge,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(64, 48),
        backgroundColor: Colors.white,
        side: const BorderSide(color: Aqua.edge),
        shape: _shape,
        textStyle: text.labelLarge,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        minimumSize: const Size(48, 48),
        shape: _shape,
        textStyle: text.labelLarge,
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: field(Aqua.edge),
      enabledBorder: field(Aqua.edge),
      focusedBorder: field(Aqua.main, 2),
      errorBorder: field(colours.error),
      focusedErrorBorder: field(colours.error, 2),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: Colors.white,
      selectedColor: Aqua.tint,
      checkmarkColor: Aqua.main,
      side: const BorderSide(color: Aqua.edge),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(10)),
      ),
      labelStyle: _type(14, 20, FontWeight.w500, Aqua.ink),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        backgroundColor: WidgetStateProperty.resolveWith(
          (states) =>
              states.contains(WidgetState.selected) ? Aqua.main : Colors.white,
        ),
        foregroundColor: WidgetStateProperty.resolveWith(
          (states) =>
              states.contains(WidgetState.selected) ? Colors.white : Aqua.ink,
        ),
        side: const WidgetStatePropertyAll(BorderSide(color: Aqua.edge)),
        shape: const WidgetStatePropertyAll(_shape),
      ),
    ),
    dialogTheme: const DialogThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: _shape,
    ),
    popupMenuTheme: const PopupMenuThemeData(
      color: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: _shape,
    ),
  );
}
