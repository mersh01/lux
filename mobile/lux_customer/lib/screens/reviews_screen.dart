import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/lux_widgets.dart';
import '../widgets/star_rating.dart';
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

  void _openHotel(HotelReviewPost post) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => RestaurantScreen(hotel: _hotelFor(post)),
      ),
    );
  }

  Future<void> _openComments(HotelReviewPost post, {bool photosOnly = false}) async {
    final updated = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: LuxColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (_) => _FacebookCommentsSheet(
        post: post,
        hotel: _hotelFor(post),
        photosOnly: photosOnly,
      ),
    );
    if (updated == true) await _load();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final posts = _loading || _error != null ? const <HotelReviewPost>[] : _posts;

    return Scaffold(
      backgroundColor: LuxColors.bg,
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
              SliverError(_error!)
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
                  return _FeedPostCard(
                    post: post,
                    onOpenHotel: () => _openHotel(post),
                    onComment: () => _openComments(post),
                    onPhotos: () => _openComments(post, photosOnly: true),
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

class SliverError extends StatelessWidget {
  const SliverError(this.message, {super.key});
  final String message;

  @override
  Widget build(BuildContext context) {
    return SliverFillRemaining(
      child: Center(
        child: Text(message, style: const TextStyle(color: LuxColors.badge)),
      ),
    );
  }
}

/// Feed card: photo + compact rating + Comment / Photos (no comment thread).
class _FeedPostCard extends StatelessWidget {
  const _FeedPostCard({
    required this.post,
    required this.onOpenHotel,
    required this.onComment,
    required this.onPhotos,
  });

  final HotelReviewPost post;
  final VoidCallback onOpenHotel;
  final VoidCallback onComment;
  final VoidCallback onPhotos;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final guestPhotos = post.allPhotos.where((p) => p != post.image).toList();
    final commentCount =
        post.comments.where((c) => c.comment.trim().isNotEmpty || c.images.isNotEmpty).length;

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
                itemBuilder: (_, i) => GestureDetector(
                  onTap: onPhotos,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: SizedBox(
                      width: 84,
                      height: 84,
                      child: LuxNetworkImage(url: guestPhotos[i]),
                    ),
                  ),
                ),
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InkWell(
                  onTap: onOpenHotel,
                  child: Text(
                    post.name,
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                  ),
                ),
                const SizedBox(height: 6),
                // Compact rating summary (Facebook-style reaction row).
                Row(
                  children: [
                    Icon(Icons.star, size: 16, color: LuxColors.star),
                    const SizedBox(width: 4),
                    Text(
                      post.rating.toStringAsFixed(1),
                      style: TextStyle(
                        color: LuxColors.muted,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (post.reviewCount > 0) ...[
                      Text(' · ', style: TextStyle(color: LuxColors.muted)),
                      Text(
                        '${post.reviewCount}',
                        style: TextStyle(color: LuxColors.muted, fontSize: 13),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
          Divider(height: 1, color: LuxColors.line),
          Row(
            children: [
              Expanded(
                child: TextButton.icon(
                  onPressed: onComment,
                  icon: Icon(Icons.chat_bubble_outline, size: 18, color: LuxColors.muted),
                  label: Text(
                    commentCount > 0
                        ? '${state.t('reviews.commentAction')} $commentCount'
                        : state.t('reviews.commentAction'),
                    style: TextStyle(color: LuxColors.muted),
                  ),
                ),
              ),
              Expanded(
                child: TextButton.icon(
                  onPressed: onPhotos,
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

/// Facebook-style comments sheet: list + bottom compose bar.
class _FacebookCommentsSheet extends StatefulWidget {
  const _FacebookCommentsSheet({
    required this.post,
    required this.hotel,
    this.photosOnly = false,
  });

  final HotelReviewPost post;
  final Hotel hotel;
  final bool photosOnly;

  @override
  State<_FacebookCommentsSheet> createState() => _FacebookCommentsSheetState();
}

class _FacebookCommentsSheetState extends State<_FacebookCommentsSheet> {
  late List<HotelReview> _comments;
  final _text = TextEditingController();
  final _focus = FocusNode();
  List<String> _pendingPhotos = [];
  bool _busy = false;
  String? _error;
  int _rating = 0;

  @override
  void initState() {
    super.initState();
    _comments = List.of(widget.post.comments)
        .where((c) => c.comment.trim().isNotEmpty || c.images.isNotEmpty)
        .toList();
    _rating = widget.hotel.myRating ?? 0;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!widget.photosOnly) _focus.requestFocus();
    });
  }

  @override
  void dispose() {
    _text.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<bool> _ensureSignedIn() async {
    final state = context.read<AppState>();
    if (state.signedIn) return true;
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
    );
    return mounted && context.read<AppState>().signedIn;
  }

  Future<void> _pickPhoto() async {
    if (!await _ensureSignedIn()) return;
    if (_pendingPhotos.length >= 4) return;
    final file = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      imageQuality: 72,
      maxWidth: 1280,
    );
    if (file == null) return;
    final bytes = await file.readAsBytes();
    setState(() {
      _pendingPhotos = [
        ..._pendingPhotos,
        'data:image/jpeg;base64,${base64Encode(bytes)}',
      ];
    });
  }

  Future<void> _send() async {
    if (!await _ensureSignedIn()) return;
    if (!mounted) return;
    final state = context.read<AppState>();
    final comment = _text.text.trim();
    if (comment.isEmpty && _pendingPhotos.isEmpty) return;
    if (comment.isEmpty) {
      setState(() => _error = state.t('reviews.needComment'));
      return;
    }
    var rating = _rating;
    if (rating < 1) rating = 5;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await state.submitReview(
        hotelId: widget.hotel.id,
        rating: rating,
        comment: comment,
        images: _pendingPhotos.isEmpty ? null : _pendingPhotos,
      );
      if (!mounted) return;
      Navigator.pop(context, true);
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
    final bottom = MediaQuery.viewInsetsOf(context).bottom;
    final photos = widget.post.allPhotos;

    return Padding(
      padding: EdgeInsets.only(bottom: bottom),
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.78,
        child: Column(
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
                  Icon(Icons.star, size: 16, color: LuxColors.star),
                  const SizedBox(width: 4),
                  Text(
                    widget.post.rating.toStringAsFixed(1),
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      widget.post.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: LuxColors.muted),
                    ),
                  ),
                ],
              ),
            ),
            Divider(height: 1, color: LuxColors.line),
            Expanded(
              child: widget.photosOnly && photos.isNotEmpty
                  ? GridView.builder(
                      padding: const EdgeInsets.all(12),
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 3,
                        mainAxisSpacing: 8,
                        crossAxisSpacing: 8,
                      ),
                      itemCount: photos.length,
                      itemBuilder: (_, i) => ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: LuxNetworkImage(url: photos[i]),
                      ),
                    )
                  : _comments.isEmpty
                      ? Center(
                          child: Text(
                            state.t('reviews.empty'),
                            style: TextStyle(color: LuxColors.muted),
                          ),
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                          itemCount: _comments.length,
                          separatorBuilder: (_, _) => const SizedBox(height: 12),
                          itemBuilder: (_, i) => _CommentBubble(review: _comments[i]),
                        ),
            ),
            if (_rating < 1) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                child: Row(
                  children: [
                    Text(
                      state.t('reviews.ratePrompt'),
                      style: TextStyle(fontSize: 12, color: LuxColors.muted),
                    ),
                    const SizedBox(width: 8),
                    StarRating(
                      value: _rating.toDouble(),
                      size: 22,
                      onRate: (v) => setState(() => _rating = v),
                    ),
                  ],
                ),
              ),
            ],
            if (_pendingPhotos.isNotEmpty)
              SizedBox(
                height: 64,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
                  itemCount: _pendingPhotos.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 8),
                  itemBuilder: (_, i) => Stack(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: Image.memory(
                          base64Decode(_pendingPhotos[i].split(',').last),
                          width: 56,
                          height: 56,
                          fit: BoxFit.cover,
                        ),
                      ),
                      Positioned(
                        right: -4,
                        top: -4,
                        child: IconButton(
                          visualDensity: VisualDensity.compact,
                          onPressed: () => setState(() {
                            _pendingPhotos = [
                              for (var j = 0; j < _pendingPhotos.length; j++)
                                if (j != i) _pendingPhotos[j],
                            ];
                          }),
                          icon: Icon(Icons.cancel, size: 18, color: LuxColors.badge),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Text(_error!, style: const TextStyle(color: LuxColors.badge, fontSize: 12)),
              ),
            // Facebook-style compose bar.
            Container(
              padding: const EdgeInsets.fromLTRB(8, 8, 8, 10),
              decoration: BoxDecoration(
                color: LuxColors.surface,
                border: Border(top: BorderSide(color: LuxColors.line)),
              ),
              child: SafeArea(
                top: false,
                child: Row(
                  children: [
                    IconButton(
                      onPressed: _busy ? null : _pickPhoto,
                      icon: Icon(Icons.photo_outlined, color: LuxColors.muted),
                    ),
                    Expanded(
                      child: TextField(
                        controller: _text,
                        focusNode: _focus,
                        minLines: 1,
                        maxLines: 4,
                        textInputAction: TextInputAction.send,
                        onSubmitted: (_) => _send(),
                        decoration: InputDecoration(
                          hintText: state.t('reviews.placeholder'),
                          filled: true,
                          fillColor: LuxColors.surfaceMuted,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 10,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(24),
                            borderSide: BorderSide.none,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    IconButton(
                      onPressed: _busy ? null : _send,
                      icon: _busy
                          ? SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: LuxColors.primary,
                              ),
                            )
                          : Icon(Icons.send, color: LuxColors.primary),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CommentBubble extends StatelessWidget {
  const _CommentBubble({required this.review});
  final HotelReview review;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final name = review.mine ? state.t('reviews.your') : review.userName;
    final initial = name.isNotEmpty ? name[0].toUpperCase() : '?';

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CircleAvatar(
          radius: 16,
          backgroundColor: LuxColors.surfaceMuted,
          child: Text(
            initial,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: LuxColors.ink,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: LuxColors.surfaceMuted,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                    if (review.comment.trim().isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(review.comment, style: const TextStyle(fontSize: 14, height: 1.35)),
                    ],
                  ],
                ),
              ),
              if (review.images.isNotEmpty) ...[
                const SizedBox(height: 6),
                SizedBox(
                  height: 72,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: review.images.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 6),
                    itemBuilder: (_, i) => ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: SizedBox(
                        width: 72,
                        height: 72,
                        child: LuxNetworkImage(url: review.images[i]),
                      ),
                    ),
                  ),
                ),
              ],
              if (review.rating > 0)
                Padding(
                  padding: const EdgeInsets.only(left: 4, top: 4),
                  child: Row(
                    children: [
                      Icon(Icons.star, size: 12, color: LuxColors.star),
                      Text(
                        ' ${review.rating.toStringAsFixed(0)}',
                        style: TextStyle(fontSize: 11, color: LuxColors.muted),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
