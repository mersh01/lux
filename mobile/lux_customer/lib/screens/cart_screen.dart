import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import 'checkout_screen.dart';
import 'login_screen.dart';

class CartScreen extends StatelessWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();

    return Scaffold(
      backgroundColor: LuxColors.bg,
      appBar: AppBar(
        title: const Text('Cart'),
        actions: [
          if (state.cart.isNotEmpty)
            TextButton(
              onPressed: () => state.clearCart(),
              child: const Text('Clear'),
            ),
        ],
      ),
      body: state.cart.isEmpty
          ? const Center(
              child: Text(
                'Your cart is empty',
                style: TextStyle(color: LuxColors.muted),
              ),
            )
          : Column(
              children: [
                Expanded(
                  child: ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: state.cart.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (context, i) {
                      final line = state.cart[i];
                      return Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: LuxColors.surface,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: LuxColors.line),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    line.item.name,
                                    style: const TextStyle(fontWeight: FontWeight.w700),
                                  ),
                                  if (line.item.hotelName != null &&
                                      line.item.hotelName!.isNotEmpty) ...[
                                    const SizedBox(height: 2),
                                    Text(
                                      line.item.hotelName!,
                                      style: const TextStyle(
                                        color: LuxColors.muted,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ],
                                  const SizedBox(height: 4),
                                  Text(
                                    state.money(line.lineTotal),
                                    style: const TextStyle(color: LuxColors.primary),
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              onPressed: () => state.setCartQty(
                                line.menuItemId,
                                line.quantity - 1,
                              ),
                              icon: const Icon(Icons.remove_circle_outline),
                            ),
                            Text(
                              '${line.quantity}',
                              style: const TextStyle(fontWeight: FontWeight.w700),
                            ),
                            IconButton(
                              onPressed: () => state.setCartQty(
                                line.menuItemId,
                                line.quantity + 1,
                              ),
                              icon: const Icon(Icons.add_circle_outline),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
                ),
                SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Total ${state.money(state.cartTotal)}',
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 16,
                            ),
                          ),
                        ),
                        FilledButton(
                          onPressed: () async {
                            if (!state.signedIn) {
                              await Navigator.of(context).push(
                                MaterialPageRoute(builder: (_) => const LoginScreen()),
                              );
                              if (!context.mounted ||
                                  !context.read<AppState>().signedIn) {
                                return;
                              }
                            }
                            if (!context.mounted) return;
                            Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => const CheckoutScreen(),
                              ),
                            );
                          },
                          child: const Text('Checkout'),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
    );
  }
}
