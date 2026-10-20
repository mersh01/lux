import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/lux_widgets.dart';
import '../widgets/star_rating.dart';
import '../widgets/write_review_sheet.dart';
import 'login_screen.dart';
import 'restaurant_screen.dart';

class ReviewsScreen extends StatefulWidget {
  const ReviewsScreen({super.key});

  @override
  State<ReviewsScreen> createState() => _ReviewsScreenState();
}

class _ReviewsScreenState extends State<ReviewsScreen> {
  List<HotelReview> _reviews = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  List<HotelReviewPost> get _posts {
    final state = context.read<AppState>();
    final byHotel = <String, List<HotelReview>>{};
    for (final r in _reviews) {
      if (r.comment.trim().isEmpty && r.images.isEmpty) continue;
      byHotel.putIfAbsent(r.hotelId, () => []).add(r);
    }
    final posts = <HotelReviewPost>[];
    for (final entry in byHotel.entries) {
      Hotel? hotel;
      for (final h in state.hotels) {
        if (h.id == entry.key) {
          hotel = h;
          break;
        }
      }
      final first = entry.value.first;
      final avg = hotel?.rating ??
          entry.value.map((r) => r.rating).reduce((a, b) => a + b) /
              entry.value.length;
      posts.add(
        HotelReviewPost(
          hotelId: entry.key,
          name: hotel?.name ?? first.hotelName ?? 'Restaurant',
          image: hotel?.image ?? first.hotelImage ?? '',
          rating: avg,
          comments: entry.value,
        ),
      );
    }
    // Keep most recent activity first (first comment in each group is newest from API).
    return posts;
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await context.read<AppState>().loadReviews();
      if (mounted) setState(() => _reviews = list);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Hotel _hotelFor(HotelReviewPost post) {
    final state = context.read<AppState>();
    for (final h in state.hotels) {
      if (h.id == post.hotelId) return h;
    }
    return Hotel(
      id: post.hotelId,
      name: post.name,
      description: '',
      image: post.image,
      address: '',
      comingSoon: false,
      rating: post.rating,
      reviews: post.reviewCount,
    );
  }

  Future<void> _commentOn(HotelReviewPost post) async {
    final state = context.read<AppState>();
    if (!state.signedIn) {
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
      );
      if (!mounted || !context.read<AppState>().signedIn) return;
    }
    final saved = await showWriteReviewSheet(context, hotel: _hotelFor(post));
    if (saved != null) await _load();
  }

  Future<void> _writeReview() async {
    final state = context.read<AppState>();
    if (!state.signedIn) {
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
      );
      if (!mounted || !context.read<AppState>().signedIn) return;
    }
    final hotels = context.read<AppState>().hotels;
    if (hotels.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(state.t('home.noPlaces'))),
      );
      return;
    }

    final picked = await showModalBottomSheet<Hotel>(
      context: context,
      backgroundColor: LuxColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) {
        return SafeArea(
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.sizeOf(ctx).height * 0.65,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                  child: Text(
                    state.t('reviews.pickPlace'),
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                ),
                Flexible(
                  child: ListView.builder(
                    shrinkWrap: true,
                    itemCount: hotels.length,
                    itemBuilder: (_, i) {
                      final h = hotels[i];
                      return ListTile(
                        leading: ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: SizedBox(
                            width: 44,
                            height: 44,
                            child: LuxNetworkImage(url: h.image),
                          ),
                        ),
                        title: Text(h.name),
                        onTap: () => Navigator.pop(ctx, h),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
    if (picked == null || !mounted) return;
    final saved = await showWriteReviewSheet(context, hotel: picked);
    if (saved != null) await _load();
  }

  void _openHotel(HotelReviewPost post) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => RestaurantScreen(hotel: _hotelFor(post)),
      ),
    );
  }

  void _openComments(HotelReviewPost post) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: LuxColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) {
        final state = context.read<AppState>();
        return DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.72,
          minChildSize: 0.4,
          maxChildSize: 0.92,
          builder: (_, scroll) {
            return Column(
              children: [
                const SizedBox(height: 10),
                Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: LuxColors.line,
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          post.name,
                          style: const TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      TextButton(
                        onPressed: () {
                          Navigator.pop(ctx);
                          _commentOn(post);
                        },
                        child: Text(state.t('reviews.commentAction')),
                      ),
                    ],
                  ),
                ),
                Divider(height: 1, color: LuxColors.line),
                Expanded(
                  child: ListView.separated(
                    controller: scroll,
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                    itemCount: post.comments.length,
                    separatorBuilder: (_, _) => Divider(color: LuxColors.line),
                    itemBuilder: (_, i) => _CommentTile(review: post.comments[i]),
                  ),
                ),
              ],
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final posts = _loading || _error != null ? const <HotelReviewPost>[] : _posts;

    return Scaffold(
      backgroundColor: LuxColors.bg,
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _writeReview,
        backgroundColor: LuxColors.primary,
        foregroundColor: LuxColors.primaryInk,
        icon: const Icon(Icons.rate_review_outlined),
        label: Text(state.t('reviews.write')),
      ),
      body: RefreshIndicator(
        color: LuxColors.primary,
        onRefresh: _load,
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverAppBar(
              pinned: true,
              title: Text(state.t('reviews.title')),
              backgroundColor: LuxColors.bg,
              foregroundColor: LuxColors.ink,
            ),
            if (_loading)
              SliverFillRemaining(
                child: Center(child: CircularProgressIndicator(color: LuxColors.primary)),
              )
            else if (_error != null)
              SliverFillRemaining(
                child: Center(
                  child: Text(_error!, style: const TextStyle(color: LuxColors.badge)),
                ),
              )
            else if (posts.isEmpty)
              SliverFillRemaining(
                hasScrollBody: false,
                child: Center(
                  child: Text(
                    state.t('reviews.empty'),
                    style: TextStyle(color: LuxColors.muted),
                  ),
                ),
              )
            else
              SliverList.separated(
                itemCount: posts.length,
                separatorBuilder: (_, _) => const SizedBox(height: 8),
                itemBuilder: (context, i) {
                  final post = posts[i];
                  return _RestaurantPostCard(
                    post: post,
                    onOpenHotel: () => _openHotel(post),
                    onComment: () => _commentOn(post),
                    onViewAll: () => _openComments(post),
                  );
                },
              ),
            const SliverToBoxAdapter(child: SizedBox(height: 100)),
          ],
        ),
      ),
    );
  }
}

class _RestaurantPostCard extends StatelessWidget {
  const _RestaurantPostCard({
    required this.post,
    required this.onOpenHotel,
    required this.onComment,
    required this.onViewAll,
  });

  final HotelReviewPost post;
  final VoidCallback onOpenHotel;
  final VoidCallback onComment;
  final VoidCallback onViewAll;

  static const _previewCount = 3;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final preview = post.comments.take(_previewCount).toList();
    final photos = post.allPhotos;
    final guestPhotos = photos.length > 1 ? photos.skip(1).toList() : const <String>[];

    return Material(
      color: LuxColors.surface,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: onOpenHotel,
            child: post.image.isNotEmpty
                ? AspectRatio(
                    aspectRatio: 16 / 10,
                    child: LuxNetworkImage(url: post.image),
                  )
                : Container(
                    height: 160,
                    color: LuxColors.surfaceMuted,
                    alignment: Alignment.center,
                    child: Icon(Icons.restaurant, color: LuxColors.muted, size: 40),
                  ),
          ),
          if (guestPhotos.isNotEmpty)
            SizedBox(
              height: 84,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                itemCount: guestPhotos.length,
                separatorBuilder: (_, _) => const SizedBox(width: 8),
                itemBuilder: (_, i) => ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: SizedBox(
                    width: 84,
                    height: 84,
                    child: LuxNetworkImage(url: guestPhotos[i]),
                  ),
                ),
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InkWell(
                  onTap: onOpenHotel,
                  child: Text(
                    post.name,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    StarRating(value: post.rating, size: 16, readOnly: true),
                    const SizedBox(width: 8),
                    Text(
                      '${post.rating.toStringAsFixed(1)} · ${state.t('reviews.count', {
                            'n': '${post.reviewCount}',
                          })}',
                      style: TextStyle(color: LuxColors.muted, fontSize: 13),
                    ),
                  ],
                ),
              ],
            ),
          ),
          // Facebook-style comment thread under the post.
          if (preview.isNotEmpty) ...[
            const SizedBox(height: 8),
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 220),
              child: ListView.separated(
                shrinkWrap: true,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: preview.length,
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (_, i) => _CommentTile(review: preview[i], compact: true),
              ),
            ),
            if (post.reviewCount > _previewCount)
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton(
                  onPressed: onViewAll,
                  child: Text(state.t('reviews.viewAllComments')),
                ),
              )
            else
              const SizedBox(height: 4),
          ] else
            const SizedBox(height: 8),
          Divider(height: 1, color: LuxColors.line),
          Row(
            children: [
              Expanded(
                child: TextButton.icon(
                  onPressed: onComment,
                  icon: Icon(Icons.chat_bubble_outline, size: 18, color: LuxColors.muted),
                  label: Text(
                    '${state.t('reviews.commentAction')}${post.reviewCount > 0 ? ' ${post.reviewCount}' : ''}',
                    style: TextStyle(color: LuxColors.muted),
                  ),
                ),
              ),
              Expanded(
                child: TextButton.icon(
                  onPressed: onViewAll,
                  icon: Icon(Icons.photo_library_outlined, size: 18, color: LuxColors.muted),
                  label: Text(
                    state.t('reviews.photos'),
                    style: TextStyle(color: LuxColors.muted),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _CommentTile extends StatelessWidget {
  const _CommentTile({required this.review, this.compact = false});

  final HotelReview review;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final name = review.mine ? state.t('reviews.your') : review.userName;
    final initial = name.isNotEmpty ? name[0].toUpperCase() : '?';

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CircleAvatar(
          radius: compact ? 14 : 16,
          backgroundColor: LuxColors.surfaceMuted,
          child: Text(
            initial,
            style: TextStyle(
              fontSize: compact ? 11 : 13,
              fontWeight: FontWeight.w700,
              color: LuxColors.ink,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: LuxColors.surfaceMuted,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        name,
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                      ),
                    ),
                    if (review.rating > 0) ...[
                      const SizedBox(width: 6),
                      Icon(Icons.star, size: 12, color: LuxColors.star),
                      Text(
                        review.rating.toStringAsFixed(0),
                        style: TextStyle(fontSize: 12, color: LuxColors.muted),
                      ),
                    ],
                  ],
                ),
                if (review.comment.trim().isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    review.comment,
                    maxLines: compact ? 3 : null,
                    overflow: compact ? TextOverflow.ellipsis : TextOverflow.visible,
                    style: const TextStyle(fontSize: 14, height: 1.35),
                  ),
                ],
                if (review.images.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  SizedBox(
                    height: 64,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: review.images.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 6),
                      itemBuilder: (_, i) => ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: SizedBox(
                          width: 64,
                          height: 64,
                          child: LuxNetworkImage(url: review.images[i]),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}
