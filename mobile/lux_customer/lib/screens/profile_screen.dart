import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'login_screen.dart';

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
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await context.read<AppState>().updateProfile(
            name: _name.text.trim(),
            phone: _phone.text.trim(),
            address: _address.text.trim(),
          );
      setState(() => _message = 'Saved');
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
      appBar: AppBar(title: const Text('Profile')),
      body: !state.signedIn
          ? Center(
              child: FilledButton(
                onPressed: () {
                  Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const LoginScreen()),
                  );
                },
                child: const Text('Sign in'),
              ),
            )
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                Text(
                  state.user!.email,
                  style: const TextStyle(color: LuxColors.muted),
                ),
                const SizedBox(height: 16),
                TextField(
                  controller: _name,
                  decoration: const InputDecoration(labelText: 'Name'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _phone,
                  decoration: const InputDecoration(labelText: 'Phone'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _address,
                  decoration: const InputDecoration(labelText: 'Delivery address'),
                  maxLines: 2,
                ),
                if (_message != null) ...[
                  const SizedBox(height: 12),
                  Text(_message!),
                ],
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: _busy ? null : _save,
                  child: Text(_busy ? 'Saving…' : 'Save'),
                ),
                const SizedBox(height: 12),
                OutlinedButton(
                  onPressed: () {
                    state.logout();
                    Navigator.of(context).popUntil((r) => r.isFirst);
                  },
                  child: const Text('Sign out'),
                ),
              ],
            ),
    );
  }
}
