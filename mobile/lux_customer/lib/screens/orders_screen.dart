import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'login_screen.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => OrdersScreenState();
}

class OrdersScreenState extends State<OrdersScreen> {
  List<Order> _orders = [];
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> reload() => _load();

  Future<void> _load() async {
    final state = context.read<AppState>();
    if (!state.signedIn) {
      setState(() {
        _orders = [];
        _loading = false;
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await state.loadOrders();
      if (mounted) setState(() => _orders = list);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    if (!state.signedIn) {
      return Center(
        child: FilledButton(
          onPressed: () async {
            await Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const LoginScreen()),
            );
            _load();
          },
          child: Text(state.t('orders.signIn')),
        ),
      );
    }

    if (_loading && _orders.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    return RefreshIndicator(
      color: LuxColors.primary,
      onRefresh: _load,
      child: _error != null
          ? ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(_error!, style: const TextStyle(color: Colors.red)),
                ),
              ],
            )
          : _orders.isEmpty
              ? ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: [
                    const SizedBox(height: 120),
                    Center(child: Text(state.t('orders.empty'))),
                  ],
                )
              : ListView.separated(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.all(16),
                  itemCount: _orders.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, i) {
                    final o = _orders[i];
                    final when = o.createdAt != null
                        ? DateFormat.MMMd().add_jm().format(o.createdAt!.toLocal())
                        : '';
                    return Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: LuxColors.surface,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: LuxColors.line),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                '#${o.number}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 16,
                                ),
                              ),
                              const Spacer(),
                              _StatusChip(status: o.status, pay: o.paymentStatus),
                            ],
                          ),
                          if (o.hotelName != null) ...[
                            const SizedBox(height: 4),
                            Text(o.hotelName!,
                                style: TextStyle(color: LuxColors.muted)),
                          ],
                          const SizedBox(height: 8),
                          Text(
                            o.items
                                .map((it) => '${it.quantity}× ${it.name}')
                                .join(', '),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              Text(
                                state.money(o.total),
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  color: LuxColors.primary,
                                ),
                              ),
                              const Spacer(),
                              Text(when,
                                  style: TextStyle(
                                    color: LuxColors.muted,
                                    fontSize: 12,
                                  )),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.status, required this.pay});
  final String status;
  final String pay;

  @override
  Widget build(BuildContext context) {
    final label = status == 'pending_payment' || pay == 'pending'
        ? 'Awaiting payment'
        : status.replaceAll('_', ' ');
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: LuxColors.surfaceMuted,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
      ),
    );
  }
}
