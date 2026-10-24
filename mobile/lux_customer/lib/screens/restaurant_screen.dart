import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/lux_widgets.dart';
import '../widgets/star_rating.dart';
import 'login_screen.dart';
import 'menu_item_screen.dart';

class RestaurantScreen extends StatefulWidget {
  const RestaurantScreen({
    super.key,
    required this.hotel,
    this.focusMenuItemId,
  });
  final Hotel hotel;

  /// When set (e.g. from a promo), highlight that dish after load.
  final String? focusMenuItemId;

  @override
  State<RestaurantScreen> createState() => _RestaurantScreenState();
}

class _RestaurantScreenState extends State<RestaurantScreen> {
  late Hotel _hotel;
  List<MenuItem> _items = [];
  bool _loading = true;
  bool _ratingBusy = false;
  String? _error;
  String _category = 'All';

  @override
  void initState() {
    super.initState();
    _hotel = widget.hotel;
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final state = context.read<AppState>();
      final items = await state.loadMenu(_hotel.id);
      // Refresh hotel so myRating / average stay current.
      Hotel? fresh;
      for (final h in state.hotels) {
        if (h.id == _hotel.id) {
          fresh = h;
          break;
        }
      }
      if (!mounted) return;
      setState(() {
        _items = items;
        if (fresh != null) _hotel = fresh;
      });
      final focusId = widget.focusMenuItemId;
      if (focusId != null && focusId.isNotEmpty) {
        final focus = items.where((i) => i.id == focusId).toList();
        if (focus.isNotEmpty) {
          final cat = focus.first.category;
          if (cat != null && cat.isNotEmpty) {
            setState(() => _category = cat);
          }
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (!mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(focus.first.name),
                action: SnackBarAction(
                  label: 'Add',
                  onPressed: () => _add(focus.first),
                ),
                duration: const Duration(seconds: 5),
              ),
            );
          });
        }
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<bool> _ensureSignedIn() async {
    final state = context.read<AppState>();
    if (state.signedIn) return true;
    await Navigator.of(
      context,
    ).push(MaterialPageRoute(builder: (_) => const LoginScreen()));
    return mounted && context.read<AppState>().signedIn;
  }

  Future<void> _rate(int stars) async {
    if (_ratingBusy) return;
    if (!await _ensureSignedIn()) return;
    if (!mounted) return;
    setState(() => _ratingBusy = true);
    try {
      final hotel = await context.read<AppState>().rateHotel(_hotel.id, stars);
      if (mounted) setState(() => _hotel = hotel);
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.message)));
    } finally {
      if (mounted) setState(() => _ratingBusy = false);
    }
  }

  Future<void> _add(MenuItem item) async {
    try {
      await context.read<AppState>().addToCart(item);
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Added ${item.name}')));
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  Future<void> _like(MenuItem item) async {
    if (!await _ensureSignedIn()) return;
    if (!mounted) return;
    try {
      final state = context.read<AppState>();
      await state.toggleLike(item);
      if (!mounted) return;
      setState(() => _items = List.of(state.menu));
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final money = state.money;
    final cats = <String>{
      'All',
      ..._items
          .map((i) => i.category)
          .whereType<String>()
          .where((c) => c.isNotEmpty),
    }.toList();
    final shown = _category == 'All'
        ? _items
        : _items.where((i) => i.category == _category).toList();
    final avg = _hotel.rating ?? 0;
    final count = _hotel.reviews;
    final mine = (_hotel.myRating ?? 0).toDouble();

    return Scaffold(
      backgroundColor: LuxColors.bg,
      body: CustomScrollView(
        slivers: [
          SliverAppBar(
            expandedHeight: 200,
            pinned: true,
            backgroundColor: LuxColors.header,
            flexibleSpace: FlexibleSpaceBar(
              background: LuxNetworkImage(url: _hotel.image),
            ),
          ),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _hotel.name,
                    style: const TextStyle(
                      fontSize: 28,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  if (_hotel.address.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Icon(
                          Icons.place_outlined,
                          size: 16,
                          color: LuxColors.muted,
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            _hotel.address,
                            style: TextStyle(color: LuxColors.muted),
                          ),
                        ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      StarRating(
                        value: mine > 0 ? mine : avg,
                        size: 18,
                        onRate: _ratingBusy ? null : _rate,
                      ),
                      const SizedBox(width: 6),
                      if (count > 0)
                        Text(
                          '${avg.toStringAsFixed(1)} (${state.t('reviews.count', {'n': '$count'})})',
                          style: TextStyle(
                            fontWeight: FontWeight.w600,
                            color: LuxColors.muted,
                            fontSize: 13,
                          ),
                        )
                      else
                        Text(
                          state.t('reviews.ratePrompt'),
                          style: TextStyle(
                            color: LuxColors.muted,
                            fontSize: 13,
                          ),
                        ),
                      if (_ratingBusy) ...[
                        const SizedBox(width: 8),
                        SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: LuxColors.primary,
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ),
          SliverToBoxAdapter(
            child: SizedBox(
              height: 48,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                children: cats
                    .map(
                      (c) => Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(c),
                          selected: _category == c,
                          onSelected: (_) => setState(() => _category = c),
                          selectedColor: LuxColors.ink,
                          labelStyle: TextStyle(
                            color: _category == c
                                ? LuxColors.bg
                                : LuxColors.ink,
                            fontWeight: FontWeight.w500,
                          ),
                          side: BorderSide(color: LuxColors.line),
                          backgroundColor: LuxColors.surface,
                        ),
                      ),
                    )
                    .toList(),
              ),
            ),
          ),
          if (_loading)
            SliverFillRemaining(
              child: Center(
                child: CircularProgressIndicator(color: LuxColors.primary),
              ),
            )
          else if (_error != null)
            SliverFillRemaining(
              child: Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(_error!, textAlign: TextAlign.center),
                ),
              ),
            )
          else if (shown.isEmpty)
            SliverFillRemaining(
              hasScrollBody: false,
              child: Center(
                child: Text(
                  'No menu items yet',
                  style: TextStyle(color: LuxColors.muted),
                ),
              ),
            )
          else
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
              sliver: SliverList.separated(
                itemCount: shown.length,
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (context, i) {
                  final item = shown[i];
                  final focused = item.id == widget.focusMenuItemId;
                  return DecoratedBox(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(LuxColors.radiusLg),
                      border: focused
                          ? Border.all(color: LuxColors.primary, width: 2)
                          : null,
                    ),
                    child: MenuRow(
                      name: item.name,
                      description: item.description,
                      priceLabel: money(item.price),
                      imageUrl: item.image,
                      liked: item.liked,
                      likes: item.likes,
                      onOpen: () {
                        Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => MenuItemScreen(item: item),
                          ),
                        );
                      },
                      onAdd: () => _add(item),
                      onLike: () => _like(item),
                    ),
                  );
                },
              ),
            ),
        ],
      ),
    );
  }
}
