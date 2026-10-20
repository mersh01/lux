import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../l10n/app_strings.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'login_screen.dart';
import 'notifications_screen.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _address = TextEditingController();
  bool _busy = false;
  bool _hydrated = false;
  String? _message;
  String? _userId;

  void _hydrateFromState(AppState state) {
    final user = state.user;
    if (user == null) {
      _hydrated = false;
      _userId = null;
      return;
    }
    if (_userId == user.id && _hydrated) return;
    _userId = user.id;
    _hydrated = true;
    _name.text = user.name;
    _phone.text = user.phone;
    _address.text = user.address;
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _address.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final state = context.read<AppState>();
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await state.updateProfile(
        name: _name.text.trim(),
        phone: _phone.text.trim(),
        address: _address.text.trim(),
      );
      setState(() => _message = state.t('profile.saved'));
    } on ApiException catch (e) {
      setState(() => _message = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    _hydrateFromState(state);

    return Scaffold(
      backgroundColor: LuxColors.bg,
      appBar: AppBar(title: Text(state.t('profile.title'))),
      body: !state.signedIn
          ? Center(
              child: FilledButton(
                onPressed: () {
                  Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const LoginScreen()),
                  );
                },
                child: Text(state.t('profile.signIn')),
              ),
            )
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                Text(
                  state.user!.email,
                  style: TextStyle(color: LuxColors.muted),
                ),
                const SizedBox(height: 20),
                Text(
                  state.t('profile.settings'),
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 8),
                Container(
                  decoration: BoxDecoration(
                    color: LuxColors.surface,
                    borderRadius: BorderRadius.circular(LuxColors.radiusLg),
                    border: Border.all(color: LuxColors.line),
                  ),
                  child: Column(
                    children: [
                      ListTile(
                        leading: Icon(Icons.language, color: LuxColors.ink),
                        title: Text(state.t('profile.language')),
                        subtitle: Text(AppStrings.localeLabel(state.locale)),
                        trailing: DropdownButtonHideUnderline(
                          child: DropdownButton<AppLocale>(
                            value: state.locale,
                            dropdownColor: LuxColors.surface,
                            items: [
                              for (final code in AppStrings.locales)
                                DropdownMenuItem(
                                  value: code,
                                  child: Text(AppStrings.localeLabel(code)),
                                ),
                            ],
                            onChanged: (v) {
                              if (v != null) state.setLocale(v);
                            },
                          ),
                        ),
                      ),
                      Divider(height: 1, color: LuxColors.line),
                      SwitchListTile(
                        secondary: Icon(Icons.dark_mode_outlined, color: LuxColors.ink),
                        title: Text(state.t('profile.darkMode')),
                        value: state.darkMode,
                        onChanged: (v) => state.setDarkMode(v),
                      ),
                      Divider(height: 1, color: LuxColors.line),
                      ListTile(
                        leading: Icon(Icons.notifications_outlined, color: LuxColors.ink),
                        title: Text(state.t('profile.notifications')),
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            if (state.unreadNotifications > 0)
                              Container(
                                margin: const EdgeInsets.only(right: 8),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: LuxColors.primary,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  '${state.unreadNotifications}',
                                  style: TextStyle(
                                    color: LuxColors.primaryInk,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            Icon(Icons.chevron_right, color: LuxColors.muted),
                          ],
                        ),
                        onTap: () {
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => const NotificationsScreen(),
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                TextField(
                  controller: _name,
                  decoration: InputDecoration(labelText: state.t('profile.name')),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _phone,
                  decoration: InputDecoration(labelText: state.t('profile.phone')),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _address,
                  decoration: InputDecoration(labelText: state.t('profile.address')),
                  maxLines: 2,
                ),
                if (_message != null) ...[
                  const SizedBox(height: 12),
                  Text(_message!),
                ],
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: _busy ? null : _save,
                  child: Text(_busy ? state.t('profile.saving') : state.t('profile.save')),
                ),
                const SizedBox(height: 12),
                OutlinedButton(
                  onPressed: () {
                    state.logout();
                    Navigator.of(context).popUntil((r) => r.isFirst);
                  },
                  child: Text(state.t('profile.signOut')),
                ),
              ],
            ),
    );
  }
}
