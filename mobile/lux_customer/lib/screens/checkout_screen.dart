import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/api_client.dart';
import '../models/models.dart';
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
  double _feePct = 10;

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
      _feePct = (data['deliveryFeePercent'] as num?)?.toDouble() ?? 10;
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
    final cart = context.read<AppState>().cart;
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

  bool _usesPlatformDelivery(String? mode) {
    final m = mode ?? 'both';
    return m == 'platform' || m == 'both';
  }

  double _platformFee(double itemsTotal, String? deliveryMode) {
    if (!_usesPlatformDelivery(deliveryMode)) return 0;
    if (_feePct <= 0) return 0;
    return (itemsTotal * (_feePct / 100)).roundToDouble();
  }

  /// Matches server `platformDeliveryFee` (per restaurant subtotal).
  ({double fee, double grand}) _deliveryBreakdown(String? type) {
    final cart = context.read<AppState>().cart;
    final subtotal = cart.fold<double>(0, (s, l) => s + l.lineTotal);
    if (type != 'delivery') return (fee: 0, grand: subtotal);

    final groups = <String, List<CartLine>>{};
    for (final line in cart) {
      groups.putIfAbsent(line.item.hotelId, () => []).add(line);
    }
    var fee = 0.0;
    for (final lines in groups.values) {
      final sub = lines.fold<double>(0, (s, l) => s + l.lineTotal);
      fee += _platformFee(sub, lines.first.deliveryMode);
    }
    return (fee: fee, grand: subtotal + fee);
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
        final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
        if (!ok && mounted) {
          setState(() => _error = 'Could not open payment page');
          return;
        }
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Finish payment in Chapa — your cart stays until payment succeeds',
            ),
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
    final type =
        _type != null && types.contains(_type) ? _type! : (types.isEmpty ? null : types.first);
    final breakdown = _deliveryBreakdown(type);
    final subtotal = state.cartTotal;

    return Scaffold(
      backgroundColor: LuxColors.bg,
      appBar: AppBar(title: const Text('Checkout')),
      body: _loadingRules
          ? Center(child: CircularProgressIndicator(color: LuxColors.primary))
          : types.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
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
                                side: BorderSide(color: LuxColors.line),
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
                    const SizedBox(height: 20),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: LuxColors.surface,
                        borderRadius: BorderRadius.circular(LuxColors.radiusMd),
                        border: Border.all(color: LuxColors.line),
                      ),
                      child: Column(
                        children: [
                          _MoneyRow(label: 'Subtotal', value: state.money(subtotal)),
                          if (type == 'delivery') ...[
                            const SizedBox(height: 8),
                            _MoneyRow(
                              label: breakdown.fee > 0
                                  ? 'Lux delivery (${_feePct.toStringAsFixed(0)}%)'
                                  : 'Delivery fee',
                              value: breakdown.fee > 0
                                  ? state.money(breakdown.fee)
                                  : '—',
                            ),
                          ],
                          const SizedBox(height: 10),
                          Divider(color: LuxColors.line),
                          const SizedBox(height: 10),
                          _MoneyRow(
                            label: 'Total due',
                            value: state.money(breakdown.grand),
                            bold: true,
                          ),
                        ],
                      ),
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 12),
                      Text(_error!, style: TextStyle(color: LuxColors.badge)),
                    ],
                    const SizedBox(height: 28),
                    FilledButton(
                      onPressed: _busy || type == null ? null : _pay,
                      child: Text(
                        _busy
                            ? 'Starting payment…'
                            : 'Pay ${state.money(breakdown.grand)} with Chapa',
                      ),
                    ),
                  ],
                ),
    );
  }
}

class _MoneyRow extends StatelessWidget {
  const _MoneyRow({
    required this.label,
    required this.value,
    this.bold = false,
  });

  final String label;
  final String value;
  final bool bold;

  @override
  Widget build(BuildContext context) {
    final style = TextStyle(
      fontWeight: bold ? FontWeight.w800 : FontWeight.w500,
      fontSize: bold ? 16 : 14,
    );
    return Row(
      children: [
        Expanded(child: Text(label, style: style)),
        Text(value, style: style),
      ],
    );
  }
}
