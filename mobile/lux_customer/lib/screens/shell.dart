import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/app_header.dart';
import 'cart_screen.dart';
import 'favorites_screen.dart';
import 'home_screen.dart';
import 'orders_screen.dart';
import 'reviews_screen.dart';

/// Main tabs: Home · Reviews · Orders · Favorites · Cart
class AppShell extends StatefulWidget {
  const AppShell({super.key});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> with WidgetsBindingObserver {
  int _index = 0;
  final _ordersKey = GlobalKey<OrdersScreenState>();
  StreamSubscription<Uri>? _linkSub;

  static const _tabs = [
    _Tab(Icons.home_outlined, Icons.home, 'Home'),
    _Tab(Icons.star_outline, Icons.star, 'Reviews'),
    _Tab(Icons.assignment_outlined, Icons.assignment, 'Orders'),
    _Tab(Icons.favorite_border, Icons.favorite, 'Favorites'),
    _Tab(Icons.shopping_cart_outlined, Icons.shopping_cart, 'Cart'),
  ];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _listenDeepLinks();
  }

  Future<void> _listenDeepLinks() async {
    final links = AppLinks();
    try {
      final initial = await links.getInitialLink();
      if (initial != null) _handleDeepLink(initial);
    } catch (_) {}
    _linkSub = links.uriLinkStream.listen(_handleDeepLink);
  }

  void _handleDeepLink(Uri uri) {
    if (uri.scheme != 'lux') return;
    if (uri.host == 'orders' || uri.pathSegments.contains('orders')) {
      setState(() => _index = 2);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _ordersKey.currentState?.reload();
        final payment = uri.queryParameters['payment'];
        if (!mounted || payment == null) return;
        final msg = payment == 'paid'
            ? 'Payment successful'
            : payment == 'failed'
                ? 'Payment failed'
                : 'Payment still confirming — pull to refresh';
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      });
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed || !mounted) return;
    final app = context.read<AppState>();
    if (!app.signedIn) return;
    app.refreshMe();
    _ordersKey.currentState?.reload();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _linkSub?.cancel();
    super.dispose();
  }

  void _openCart() {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const CartScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final pages = [
      const HomeScreen(),
      const ReviewsScreen(),
      OrdersScreen(key: _ordersKey),
      const FavoritesScreen(),
    ];

    return Scaffold(
      backgroundColor: LuxColors.bg,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            const LuxAppHeader(),
            Expanded(
              child: IndexedStack(index: _index, children: pages),
            ),
          ],
        ),
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: LuxColors.surface,
          border: Border(top: BorderSide(color: LuxColors.line)),
        ),
        child: SafeArea(
          top: false,
          child: SizedBox(
            height: 64,
            child: Row(
              children: [
                for (var i = 0; i < _tabs.length; i++)
                  Expanded(
                    child: _NavItem(
                      tab: _tabs[i],
                      active: i < 4 ? _index == i : false,
                      badge: i == 2 && state.activeOrders > 0
                          ? '${state.activeOrders}'
                          : i == 4 && state.cartCount > 0
                              ? '${state.cartCount}'
                              : null,
                      onTap: () {
                        if (i == 4) {
                          _openCart();
                          return;
                        }
                        setState(() => _index = i);
                        if (i == 2) _ordersKey.currentState?.reload();
                      },
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Tab {
  const _Tab(this.icon, this.activeIcon, this.label);
  final IconData icon;
  final IconData activeIcon;
  final String label;
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.tab,
    required this.active,
    required this.onTap,
    this.badge,
  });

  final _Tab tab;
  final bool active;
  final VoidCallback onTap;
  final String? badge;

  @override
  Widget build(BuildContext context) {
    final color = active ? LuxColors.primary : LuxColors.muted;
    return InkWell(
      onTap: onTap,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              Icon(active ? tab.activeIcon : tab.icon, size: 22, color: color),
              if (badge != null)
                Positioned(
                  right: -10,
                  top: -6,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                    decoration: BoxDecoration(
                      color: LuxColors.primary,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      badge!,
                      style: const TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                        color: LuxColors.primaryInk,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            tab.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w500,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}
