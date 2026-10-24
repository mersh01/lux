import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/api_client.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/lux_widgets.dart';
import 'login_screen.dart';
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
        // No filter: restaurants and hotels share one nearby list.
        return hotels;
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
    try {
      await context.read<AppState>().addToCart(item);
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

  Future<void> _openPromo(Promotion promo, AppState state) async {
    // Event promos: open the external link in the browser (same as web PromoStrip).
    final link = promo.isEvent
        ? promo.eventLink
        : (promo.href != null &&
                (promo.href!.startsWith('http://') || promo.href!.startsWith('https://'))
            ? promo.href
            : null);
    if (link != null && link.isNotEmpty) {
      final uri = Uri.tryParse(link);
      if (uri != null) {
        final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
        if (!ok && mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Could not open link')),
          );
        }
        return;
      }
    }

    // Restaurant / menu promos need a hotel to open.
    if (promo.hotelId.isEmpty) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('This promotion has no link')),
        );
      }
      return;
    }

    Hotel? hotel;
    for (final h in state.hotels) {
      if (h.id == promo.hotelId) {
        hotel = h;
        break;
      }
    }
    hotel ??= Hotel(
      id: promo.hotelId,
      name: promo.hotelName ?? 'Restaurant',
      description: '',
      image: promo.image,
      address: '',
      comingSoon: false,
    );
    if (!mounted) return;
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => RestaurantScreen(
          hotel: hotel!,
          focusMenuItemId: promo.menuItemId,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final hotels = _filtered(state.hotels);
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

    return RefreshIndicator(
      color: LuxColors.primary,
      onRefresh: () => state.refreshHome(),
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          sliver: SliverToBoxAdapter(
            child: TextField(
              controller: _search,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                hintText: state.t('home.search'),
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
                  label: state.t('home.restaurants'),
                  icon: Icons.restaurant,
                  selected: _view == 'restaurants',
                  onTap: () => setState(() => _view = _view == 'restaurants' ? 'home' : 'restaurants'),
                ),
                _CatChip(
                  label: state.t('home.hotels'),
                  icon: Icons.hotel,
                  selected: _view == 'hotels',
                  onTap: () => setState(() => _view = _view == 'hotels' ? 'home' : 'hotels'),
                ),
                _CatChip(
                  label: state.t('home.delivery'),
                  icon: Icons.delivery_dining,
                  selected: _view == 'delivery',
                  onTap: () => setState(() => _view = _view == 'delivery' ? 'home' : 'delivery'),
                ),
                _CatChip(
                  label: state.t('home.pickup'),
                  icon: Icons.shopping_bag_outlined,
                  selected: _view == 'pickup',
                  onTap: () => setState(() => _view = _view == 'pickup' ? 'home' : 'pickup'),
                ),
                _CatChip(
                  label: state.t('home.dineIn'),
                  icon: Icons.coffee_outlined,
                  selected: _view == 'dine-in',
                  onTap: () => setState(() => _view = _view == 'dine-in' ? 'home' : 'dine-in'),
                ),
              ],
            ),
          ),
        ),
        if ((_view == 'home' || _view == 'restaurants') &&
            state.promotions.isNotEmpty &&
            q.isEmpty) ...[
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
            sliver: SliverToBoxAdapter(child: SectionHeader(state.t('home.promos'))),
          ),
          SliverToBoxAdapter(
            child: SizedBox(
              height: 168,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: state.promotions.length,
                separatorBuilder: (_, _) => const SizedBox(width: 12),
                itemBuilder: (context, i) {
                  final promo = state.promotions[i];
                  return PromoCard(
                    title: promo.title,
                    body: promo.body,
                    imageUrl: promo.image,
                    hotelName: promo.isEvent
                        ? (promo.linkLabel?.isNotEmpty == true
                            ? promo.linkLabel
                            : (promo.hotelName?.isNotEmpty == true
                                ? promo.hotelName
                                : 'Event'))
                        : promo.hotelName,
                    menuItemName: promo.isEvent ? null : promo.menuItemName,
                    onTap: () => _openPromo(promo, state),
                  );
                },
              ),
            ),
          ),
        ],
        if (_view == 'home' || _view == 'restaurants') ...[
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
            sliver: SliverToBoxAdapter(
              child: SectionHeader(
                q.isEmpty ? state.t('home.popular') : state.t('home.dishes'),
              ),
            ),
          ),
          if (popular.isEmpty)
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: Text(
                  state.t('home.noDishes'),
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
              _view == 'hotels'
                  ? state.t('home.hotelsNearby')
                  : state.t('home.nearby'),
            ),
          ),
        ),
        if (state.error != null)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Text(state.error!, style: TextStyle(color: LuxColors.badge)),
            ),
          ),
        if (hotelHits.isEmpty)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Text(
                state.t('home.noPlaces'),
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
                      ? '${state.t('home.restaurants')} · ${state.t('home.hotels')}'
                      : hotel.kind == 'hotel'
                          ? state.t('home.hotels')
                          : state.t('home.restaurants'),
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
        const SliverToBoxAdapter(child: SizedBox(height: 100)),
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
