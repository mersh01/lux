import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/lux_widgets.dart';
import 'login_screen.dart';

class MenuItemScreen extends StatefulWidget {
  const MenuItemScreen({super.key, required this.item});

  final MenuItem item;

  @override
  State<MenuItemScreen> createState() => _MenuItemScreenState();
}

class _MenuItemScreenState extends State<MenuItemScreen> {
  late MenuItem _item = widget.item;
  bool _busy = false;

  Future<bool> _ensureSignedIn() async {
    final state = context.read<AppState>();
    if (state.signedIn) return true;
    await Navigator.of(
      context,
    ).push(MaterialPageRoute(builder: (_) => const LoginScreen()));
    return mounted && context.read<AppState>().signedIn;
  }

  Future<void> _like() async {
    if (_busy || !await _ensureSignedIn() || !mounted) return;
    setState(() => _busy = true);
    try {
      final state = context.read<AppState>();
      await state.toggleLike(_item);
      MenuItem? updated;
      for (final item in [...state.menu, ...state.popular]) {
        if (item.id == _item.id) {
          updated = item;
          break;
        }
      }
      final nextItem = updated;
      if (mounted && nextItem != null) setState(() => _item = nextItem);
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _add() async {
    try {
      await context.read<AppState>().addToCart(_item);
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Added ${_item.name}')));
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    return Scaffold(
      backgroundColor: LuxColors.bg,
      appBar: AppBar(title: Text(state.t('item.details'))),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(LuxColors.radiusLg),
            child: AspectRatio(
              aspectRatio: 4 / 3,
              child: LuxNetworkImage(url: _item.image, icon: Icons.fastfood),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            _item.name,
            style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Text(
            state.money(_item.price),
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
          ),
          if (_item.hotelName?.isNotEmpty == true) ...[
            const SizedBox(height: 10),
            Text(_item.hotelName!, style: TextStyle(color: LuxColors.muted)),
          ],
          if (_item.description.isNotEmpty) ...[
            const SizedBox(height: 16),
            Text(_item.description, style: const TextStyle(height: 1.5)),
          ],
          const SizedBox(height: 20),
          Row(
            children: [
              LuxHeartButton(
                liked: _item.liked,
                count: _item.likes,
                disabled: _busy,
                onTap: () => _like(),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: FilledButton.icon(
                  onPressed: _add,
                  icon: const Icon(Icons.add_shopping_cart),
                  label: Text(state.t('item.addToCart')),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
