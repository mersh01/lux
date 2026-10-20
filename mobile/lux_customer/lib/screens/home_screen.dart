import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/lux_widgets.dart';
import 'login_screen.dart';
import 'profile_screen.dart';
import 'restaurant_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  String _view = 'home';
  final _search = TextEditingController();

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  List<Hotel> _filtered(List<Hotel> hotels) {
    switch (_view) {
      case 'restaurants':
        return hotels.where((h) => h.kind != 'hotel').toList();
      case 'hotels':
        return hotels.where((h) => h.kind != 'restaurant').toList();
      case 'delivery':
        return hotels
            .where((h) => h.acceptsDelivery && !h.comingSoon)
            .toList();
      case 'pickup':
        return hotels.where((h) => h.acceptsPickup && !h.comingSoon).toList();
      case 'dine-in':
        return hotels.where((h) => h.acceptsDineIn && !h.comingSoon).toList();
      default:
        return hotels.where((h) => h.kind != 'hotel').toList();
    }
  }

  Future<void> _like(MenuItem item) async {
    final state = context.read<AppState>();
    if (!state.signedIn) {
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
      );
      if (!mounted || !context.read<AppState>().signedIn) return;
    }
    try {
      await state.toggleLike(item);
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  Future<void> _add(MenuItem item) async {
    final state = context.read<AppState>();
    if (!state.signedIn) {
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
      );
      if (!mounted || !context.read<AppState>().signedIn) return;
    }
    try {
      await state.addToCart(item.id);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Added ${item.name}')),
        );
      }
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final hotels = _filtered(state.hotels);
    final stays = state.hotels
        .where((h) => h.kind == 'hotel' || h.kind == 'both')
        .toList();
    final q = _search.text.trim().toLowerCase();
    final popular = q.isEmpty
        ? state.popular
        : state.popular
            .where(
              (m) =>
                  m.name.toLowerCase().contains(q) ||
                  (m.hotelName ?? '').toLowerCase().contains(q),
            )
            .toList();
    final hotelHits = q.isEmpty
        ? hotels
        : hotels
            .where(
              (h) =>
                  h.name.toLowerCase().contains(q) ||
                  h.address.toLowerCase().contains(q),
            )
            .toList();

    return CustomScrollView(
      slivers: [
        SliverToBoxAdapter(child: _TopBar(userName: state.user?.name)),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          sliver: SliverToBoxAdapter(
            child: TextField(
              controller: _search,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(
                hintText: 'Search dishes or restaurants',
                prefixIcon: Icon(Icons.search, color: LuxColors.muted),
              ),
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: SizedBox(
            height: 56,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              children: [
                _CatChip(
                  label: 'Restaurants',
                  icon: Icons.restaurant,
                  selected: _view == 'restaurants' || _view == 'home',
                  onTap: () => setState(() => _view = 'restaurants'),
                ),
                _CatChip(
                  label: 'Hotels',
                  icon: Icons.hotel,
                  selected: _view == 'hotels',
                  onTap: () => setState(() => _view = 'hotels'),
                ),
                _CatChip(
                  label: 'Delivery',
                  icon: Icons.delivery_dining,
                  selected: _view == 'delivery',
                  onTap: () => setState(() => _view = 'delivery'),
                ),
                _CatChip(
                  label: 'Takeaway',
                  icon: Icons.shopping_bag_outlined,
                  selected: _view == 'pickup',
                  onTap: () => setState(() => _view = 'pickup'),
                ),
                _CatChip(
                  label: 'Dine-in',
                  icon: Icons.coffee_outlined,
                  selected: _view == 'dine-in',
                  onTap: () => setState(() => _view = 'dine-in'),
                ),
              ],
            ),
          ),
        ),
        if (_view == 'home' || _view == 'restaurants') ...[
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
            sliver: SliverToBoxAdapter(
              child: SectionHeader(q.isEmpty ? 'Popular dishes' : 'Dishes'),
            ),
          ),
          if (popular.isEmpty)
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: Text(
                  'No dishes nearby yet.',
                  style: TextStyle(color: LuxColors.muted),
                ),
              ),
            )
          else
            SliverToBoxAdapter(
              child: SizedBox(
                height: 288,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: popular.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 12),
                  itemBuilder: (context, i) {
                    final item = popular[i];
                    return SizedBox(
                      width: MediaQuery.sizeOf(context).width * 0.68,
                      child: DishCard(
                        name: item.name,
                        hotelName: item.hotelName ?? '',
                        priceLabel: state.money(item.price),
                        imageUrl: item.image,
                        liked: item.liked,
                        likes: item.likes,
                        canLike: item.canLike,
                        onOpen: () {
                          Hotel? hotel;
                          for (final h in state.hotels) {
                            if (h.id == item.hotelId) {
                              hotel = h;
                              break;
                            }
                          }
                          if (hotel != null) {
                            Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => RestaurantScreen(hotel: hotel!),
                              ),
                            );
                          }
                        },
                        onAdd: () => _add(item),
                        onLike: () => _like(item),
                      ),
                    );
                  },
                ),
              ),
            ),
        ],
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 24, 16, 0),
          sliver: SliverToBoxAdapter(
            child: SectionHeader(
              _view == 'hotels' ? 'Hotels nearby' : 'Nearby',
            ),
          ),
        ),
        if (state.error != null)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Text(state.error!, style: const TextStyle(color: LuxColors.badge)),
            ),
          ),
        if (hotelHits.isEmpty)
          const SliverToBoxAdapter(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'No places in range yet.',
                style: TextStyle(color: LuxColors.muted),
              ),
            ),
          )
        else
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
            sliver: SliverList.separated(
              itemCount: hotelHits.length,
              separatorBuilder: (_, _) => const SizedBox(height: 16),
              itemBuilder: (context, i) {
                final hotel = hotelHits[i];
                return RestaurantCard(
                  name: hotel.name,
                  description: hotel.description,
                  imageUrl: hotel.image,
                  address: hotel.address,
                  rating: hotel.rating,
                  comingSoon: hotel.comingSoon,
                  kindLabel: hotel.kind == 'both'
                      ? 'Restaurants · Hotels'
                      : hotel.kind == 'hotel'
                          ? 'Hotels'
                          : 'Restaurants',
                  onOpen: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => RestaurantScreen(hotel: hotel),
                      ),
                    );
                  },
                );
              },
            ),
          ),
        if (_view == 'home' && stays.isNotEmpty) ...[
          const SliverPadding(
            padding: EdgeInsets.fromLTRB(16, 8, 16, 0),
            sliver: SliverToBoxAdapter(child: SectionHeader('Popular hotels')),
          ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
            sliver: SliverList.separated(
              itemCount: stays.length,
              separatorBuilder: (_, _) => const SizedBox(height: 16),
              itemBuilder: (context, i) {
                final hotel = stays[i];
                return RestaurantCard(
                  name: hotel.name,
                  description: hotel.description,
                  imageUrl: hotel.image,
                  address: hotel.address,
                  rating: hotel.rating,
                  comingSoon: hotel.comingSoon,
                  kindLabel: 'Hotels',
                  onOpen: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => RestaurantScreen(hotel: hotel),
                      ),
                    );
                  },
                );
              },
            ),
          ),
        ] else
          const SliverToBoxAdapter(child: SizedBox(height: 100)),
      ],
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({this.userName});
  final String? userName;

  @override
  Widget build(BuildContext context) {
    return Container(
      color: LuxColors.header,
      padding: EdgeInsets.only(
        top: MediaQuery.paddingOf(context).top + 8,
        left: 16,
        right: 12,
        bottom: 12,
      ),
      child: Row(
        children: [
          GestureDetector(
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const ProfileScreen()),
              );
            },
            child: const Text(
              'LX',
              style: TextStyle(
                color: LuxColors.primary,
                fontWeight: FontWeight.w800,
                fontSize: 22,
                letterSpacing: -0.5,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'DELIVERING TO',
                  style: TextStyle(
                    fontSize: 10,
                    letterSpacing: 1.2,
                    color: Color(0x8CF3EDE4),
                    fontWeight: FontWeight.w600,
                  ),
                ),
                Text(
                  userName != null ? 'Hi ${userName!.split(' ').first}' : 'Set your location',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: LuxColors.headerInk,
                    fontWeight: FontWeight.w500,
                    fontSize: 14,
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const ProfileScreen()),
              );
            },
            icon: const Icon(Icons.person_outline, color: LuxColors.headerInk),
          ),
        ],
      ),
    );
  }
}

class _CatChip extends StatelessWidget {
  const _CatChip({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: Material(
        color: selected ? LuxColors.header : LuxColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          side: BorderSide(color: selected ? LuxColors.header : LuxColors.line),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(LuxColors.radiusMd),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Row(
              children: [
                Icon(
                  icon,
                  size: 16,
                  color: selected ? LuxColors.headerInk : LuxColors.ink,
                ),
                const SizedBox(width: 8),
                Text(
                  label,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                    color: selected ? LuxColors.headerInk : LuxColors.ink,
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
