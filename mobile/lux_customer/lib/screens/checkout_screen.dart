import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/api_client.dart';
import '../state/app_state.dart';
import '../theme.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  String? _type;
  final _address = TextEditingController();
  final _email = TextEditingController();
  bool _busy = false;
  bool _loadingRules = true;
  String? _error;
  List<String> _types = const [];
  bool _enableDelivery = true;
  bool _enablePickup = true;
  bool _enableDineIn = true;

  @override
  void initState() {
    super.initState();
    final user = context.read<AppState>().user;
    _address.text = user?.address ?? '';
    if (user != null && !user.isGuest) {
      _email.text = user.email;
    }
    _loadRules();
  }

  Future<void> _loadRules() async {
    try {
      final data = await context.read<AppState>().api.get('/api/settings')
          as Map<String, dynamic>;
      _enableDelivery = data['enableDelivery'] != false;
      _enablePickup = data['enablePickup'] != false;
      _enableDineIn = data['enableDineIn'] != false;
    } catch (_) {
      // Defaults stay enabled.
    }
    if (mounted) {
      setState(() {
        _loadingRules = false;
        _types = _computeTypes();
        _type = _types.isEmpty ? null : _types.first;
      });
    }
  }

  List<String> _computeTypes() {
    final cart = context.read<AppState>().me.cart;
    if (cart.isEmpty) return const [];
    final delivery = _enableDelivery && cart.every((l) => l.acceptsDelivery);
    final pickup = _enablePickup && cart.every((l) => l.acceptsPickup);
    final hotels = cart.map((l) => l.item.hotelId).toSet();
    final dineIn =
        _enableDineIn && hotels.length == 1 && cart.every((l) => l.acceptsDineIn);
    return [
      if (delivery) 'delivery',
      if (pickup) 'pickup',
      if (dineIn) 'dine-in',
    ];
  }

  @override
  void dispose() {
    _address.dispose();
    _email.dispose();
    super.dispose();
  }

  String _label(String id) {
    switch (id) {
      case 'pickup':
        return 'Takeaway';
      case 'dine-in':
        return 'Dine-in';
      default:
        return 'Delivery';
    }
  }

  Future<void> _pay() async {
    final type = _type;
    if (type == null) return;
    final state = context.read<AppState>();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final result = await state.checkout(
        type: type,
        address: type == 'delivery' ? _address.text.trim() : null,
        lat: state.user?.lat,
        lng: state.user?.lng,
        paymentEmail: state.user?.isGuest == true ? _email.text.trim() : null,
      );
      final url = result['checkoutUrl'] as String?;
      if (url != null && url.isNotEmpty) {
        final uri = Uri.parse(url);
        // External browser so Chapa can redirect to lux:// and reopen the app.
        final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
        if (!ok && mounted) {
          setState(() => _error = 'Could not open payment page');
          return;
        }
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Finish payment — Lux will reopen on Orders'),
          ),
        );
        Navigator.of(context).popUntil((r) => r.isFirst);
      }
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final needsEmail = state.user?.isGuest == true;
    final types = _loadingRules ? _types : _computeTypes();
    final type = _type != null && types.contains(_type) ? _type! : (types.isEmpty ? null : types.first);

    return Scaffold(
      backgroundColor: LuxColors.bg,
      appBar: AppBar(title: const Text('Checkout')),
      body: _loadingRules
          ? const Center(child: CircularProgressIndicator(color: LuxColors.primary))
          : types.isEmpty
              ? const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      'Ordering unavailable — delivery, takeaway, and dine-in are all off for this cart.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: LuxColors.muted),
                    ),
                  ),
                )
              : ListView(
                  padding: const EdgeInsets.all(20),
                  children: [
                    Text(
                      'Pay with Chapa',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Cart total ${state.money(state.me.cartTotal)}',
                      style: const TextStyle(color: LuxColors.muted),
                    ),
                    const SizedBox(height: 20),
                    if (types.length == 1)
                      Text(
                        'Order type: ${_label(types.first)} (only option)',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      )
                    else
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: types
                            .map(
                              (id) => ChoiceChip(
                                label: Text(_label(id)),
                                selected: type == id,
                                onSelected: (_) => setState(() => _type = id),
                                selectedColor: LuxColors.header,
                                labelStyle: TextStyle(
                                  color: type == id ? LuxColors.headerInk : LuxColors.ink,
                                  fontWeight: FontWeight.w500,
                                ),
                                side: const BorderSide(color: LuxColors.line),
                                backgroundColor: LuxColors.surface,
                              ),
                            )
                            .toList(),
                      ),
                    if (type == 'delivery') ...[
                      const SizedBox(height: 16),
                      TextField(
                        controller: _address,
                        decoration: const InputDecoration(
                          labelText: 'Delivery address',
                        ),
                        maxLines: 2,
                      ),
                    ],
                    if (needsEmail) ...[
                      const SizedBox(height: 16),
                      TextField(
                        controller: _email,
                        keyboardType: TextInputType.emailAddress,
                        decoration: const InputDecoration(
                          labelText: 'Email for receipt',
                          helperText: 'Required for Chapa payment',
                        ),
                      ),
                    ],
                    if (_error != null) ...[
                      const SizedBox(height: 12),
                      Text(_error!, style: const TextStyle(color: LuxColors.badge)),
                    ],
                    const SizedBox(height: 28),
                    FilledButton(
                      onPressed: _busy || type == null ? null : _pay,
                      child: Text(_busy ? 'Starting payment…' : 'Pay with Chapa'),
                    ),
                  ],
                ),
    );
  }
}
