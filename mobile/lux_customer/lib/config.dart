/// Lux API base URL.
///
/// Defaults:
/// - Android emulator → host machine on `10.0.2.2:3000`
/// - iOS simulator / desktop → `localhost:3000`
///
/// Override: `flutter run --dart-define=API_BASE=https://your-lux.host`
///
/// Release builds default to production in [defaultApiBase] (main.dart).
class Config {
  static const String apiBase = String.fromEnvironment(
    'API_BASE',
    defaultValue: '',
  );
}
