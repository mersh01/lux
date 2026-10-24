import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'config.dart';
import 'screens/login_screen.dart';
import 'screens/shell.dart';
import 'state/app_state.dart';
import 'theme.dart';

const _productionApi = 'https://lux-smoky-sigma.vercel.app';

String defaultApiBase() {
  if (Config.apiBase.isNotEmpty) {
    return Config.apiBase.replaceAll(RegExp(r'/$'), '');
  }
  // Release APKs must hit production — 10.0.2.2 only works on the emulator
  // and hangs forever ("Signing in…") on a real phone.
  if (kReleaseMode) return _productionApi;
  if (!kIsWeb && Platform.isAndroid) {
    return 'http://10.0.2.2:3000';
  }
  return 'http://127.0.0.1:3000';
}

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(LuxCustomerApp(baseUrl: defaultApiBase()));
}

class LuxCustomerApp extends StatelessWidget {
  const LuxCustomerApp({super.key, required this.baseUrl});

  final String baseUrl;

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (_) => AppState(baseUrl: baseUrl)..bootstrap(),
      child: Consumer<AppState>(
        builder: (context, state, _) {
          LuxColors.apply(state.darkMode);
          return MaterialApp(
            title: 'Lux',
            debugShowCheckedModeBanner: false,
            theme: LuxTheme.light(),
            darkTheme: LuxTheme.dark(),
            themeMode: state.darkMode ? ThemeMode.dark : ThemeMode.light,
            builder: (context, child) {
              final media = MediaQuery.of(context);
              final needsTop = media.padding.top < media.viewPadding.top;
              final padded = needsTop
                  ? media.copyWith(
                      padding: media.padding.copyWith(top: media.viewPadding.top),
                    )
                  : media;
              return MediaQuery(
                data: padded,
                child: child ?? const SizedBox.shrink(),
              );
            },
            home: const _Boot(),
          );
        },
      ),
    );
  }
}

class _Boot extends StatelessWidget {
  const _Boot();

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    if (state.loading) {
      return Scaffold(
        backgroundColor: LuxColors.bg,
        body: Center(
          child: CircularProgressIndicator(color: LuxColors.primary),
        ),
      );
    }
    if (!state.signedIn) {
      return const LoginScreen(asRoot: true);
    }
    return const AppShell();
  }
}
