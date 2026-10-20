/// Lux API base URL.
///
/// Defaults:
/// - Android emulator → host machine on `10.0.2.2:3000`
/// - iOS simulator / desktop → `localhost:3000`
///
/// Override: `flutter run --dart-define=API_BASE=https://your-lux.host`
class Config {
  static const String apiBase = String.fromEnvironment(
    'API_BASE',
    defaultValue: '',
  );

  static String resolveBaseUrl() {
    if (apiBase.isNotEmpty) return apiBase.replaceAll(RegExp(r'/$'), '');
    // Platform-specific defaults are set in main via resolveDefaultBase.
    return 'http://127.0.0.1:3000';
  }
}
