import 'package:flutter/material.dart';

import '../theme.dart';

class LuxNetworkImage extends StatelessWidget {
  const LuxNetworkImage({
    super.key,
    required this.url,
    this.fit = BoxFit.cover,
    this.icon = Icons.restaurant,
  });

  final String url;
  final BoxFit fit;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    if (url.isEmpty) {
      return ColoredBox(
        color: LuxColors.surfaceMuted,
        child: Center(child: Icon(icon, color: LuxColors.muted, size: 36)),
      );
    }
    return Image.network(
      url,
      fit: fit,
      errorBuilder: (_, _, _) => ColoredBox(
        color: LuxColors.surfaceMuted,
        child: Center(child: Icon(icon, color: LuxColors.muted, size: 36)),
      ),
    );
  }
}

class LuxHeartButton extends StatelessWidget {
  const LuxHeartButton({
    super.key,
    required this.liked,
    required this.count,
    required this.onTap,
    this.disabled = false,
  });

  final bool liked;
  final int count;
  final VoidCallback onTap;
  final bool disabled;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: disabled ? null : onTap,
      borderRadius: BorderRadius.circular(999),
      child: Padding(
        padding: const EdgeInsets.all(6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              liked ? Icons.favorite : Icons.favorite_border,
              size: 20,
              color: disabled
                  ? LuxColors.muted.withValues(alpha: 0.45)
                  : liked
                  ? LuxColors.badge
                  : LuxColors.ink,
            ),
            Text(
              '$count',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: disabled ? LuxColors.muted : LuxColors.ink,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class DishCard extends StatelessWidget {
  const DishCard({
    super.key,
    required this.name,
    required this.hotelName,
    required this.priceLabel,
    required this.imageUrl,
    required this.liked,
    required this.likes,
    required this.onOpen,
    required this.onAdd,
    required this.onLike,
  });

  final String name;
  final String hotelName;
  final String priceLabel;
  final String imageUrl;
  final bool liked;
  final int likes;
  final VoidCallback onOpen;
  final VoidCallback onAdd;
  final VoidCallback onLike;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: LuxColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(LuxColors.radiusLg),
        side: BorderSide(color: LuxColors.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onOpen,
        child: Stack(
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
                  flex: 5,
                  child: LuxNetworkImage(url: imageUrl, icon: Icons.fastfood),
                ),
                Expanded(
                  flex: 4,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(12, 10, 44, 10),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          name,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            height: 1.25,
                          ),
                        ),
                        if (hotelName.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            hotelName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12,
                              color: LuxColors.muted,
                            ),
                          ),
                        ],
                        const Spacer(),
                        Text(
                          priceLabel,
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            Positioned(
              right: 8,
              top: 8,
              child: Material(
                color: LuxColors.surface.withValues(alpha: 0.9),
                shape: const CircleBorder(),
                child: LuxHeartButton(
                  liked: liked,
                  count: likes,
                  onTap: onLike,
                ),
              ),
            ),
            Positioned(
              right: 10,
              bottom: 12,
              child: Material(
                color: LuxColors.primary,
                borderRadius: BorderRadius.circular(LuxColors.radiusMd),
                child: InkWell(
                  onTap: onAdd,
                  borderRadius: BorderRadius.circular(LuxColors.radiusMd),
                  child: SizedBox(
                    width: 36,
                    height: 36,
                    child: Icon(
                      Icons.add,
                      size: 18,
                      color: LuxColors.primaryInk,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class RestaurantCard extends StatelessWidget {
  const RestaurantCard({
    super.key,
    required this.name,
    required this.description,
    required this.imageUrl,
    required this.address,
    required this.onOpen,
    this.rating,
    this.comingSoon = false,
    this.kindLabel,
  });

  final String name;
  final String description;
  final String imageUrl;
  final String address;
  final double? rating;
  final bool comingSoon;
  final String? kindLabel;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: comingSoon ? 0.8 : 1,
      child: Material(
        color: LuxColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(LuxColors.radiusLg),
          side: BorderSide(color: LuxColors.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: comingSoon ? null : onOpen,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AspectRatio(
                aspectRatio: 16 / 10,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    LuxNetworkImage(url: imageUrl),
                    if (comingSoon)
                      Positioned(
                        left: 12,
                        top: 12,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: LuxColors.header.withValues(alpha: 0.8),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            'COMING SOON',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: LuxColors.headerInk,
                              letterSpacing: 0.4,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (description.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        comingSoon ? 'Coming soon' : description,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 14, color: LuxColors.muted),
                      ),
                    ],
                    if (kindLabel != null) ...[
                      const SizedBox(height: 10),
                      Text(
                        kindLabel!,
                        style: TextStyle(fontSize: 12, color: LuxColors.muted),
                      ),
                    ],
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        if (rating != null) ...[
                          Icon(Icons.star, size: 16, color: LuxColors.star),
                          const SizedBox(width: 4),
                          Text(
                            rating!.toStringAsFixed(1),
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          const Spacer(),
                        ],
                        Flexible(
                          child: Text(
                            address,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12,
                              color: LuxColors.muted,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class MenuRow extends StatelessWidget {
  const MenuRow({
    super.key,
    required this.name,
    required this.description,
    required this.priceLabel,
    required this.imageUrl,
    required this.liked,
    required this.likes,
    required this.onAdd,
    required this.onLike,
    required this.onOpen,
  });

  final String name;
  final String description;
  final String priceLabel;
  final String imageUrl;
  final bool liked;
  final int likes;
  final VoidCallback onAdd;
  final VoidCallback onLike;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: LuxColors.surface,
        borderRadius: BorderRadius.circular(LuxColors.radiusLg),
        border: Border.all(color: LuxColors.line),
      ),
      child: Row(
        children: [
          Expanded(
            child: InkWell(
              onTap: onOpen,
              borderRadius: BorderRadius.circular(LuxColors.radiusMd),
              child: Row(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(LuxColors.radiusMd),
                    child: SizedBox(
                      width: 80,
                      height: 80,
                      child: LuxNetworkImage(
                        url: imageUrl,
                        icon: Icons.fastfood,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          name,
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                        if (description.isNotEmpty) ...[
                          const SizedBox(height: 2),
                          Text(
                            description,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12,
                              color: LuxColors.muted,
                            ),
                          ),
                        ],
                        const SizedBox(height: 4),
                        Text(
                          priceLabel,
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          LuxHeartButton(
            liked: liked,
            count: likes,
            onTap: onLike,
          ),
          const SizedBox(width: 4),
          FilledButton(
            onPressed: onAdd,
            style: FilledButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              minimumSize: Size.zero,
            ),
            child: const Text('+ Add'),
          ),
        ],
      ),
    );
  }
}

class SectionHeader extends StatelessWidget {
  const SectionHeader(this.title, {super.key});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Text(
        title,
        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class PromoCard extends StatelessWidget {
  const PromoCard({
    super.key,
    required this.title,
    required this.body,
    required this.imageUrl,
    required this.onTap,
    this.hotelName,
    this.menuItemName,
  });

  final String title;
  final String body;
  final String imageUrl;
  final String? hotelName;
  final String? menuItemName;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final subtitle = menuItemName?.isNotEmpty == true
        ? menuItemName!
        : (hotelName ?? '');
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(LuxColors.radiusLg),
        child: Ink(
          width: MediaQuery.sizeOf(context).width * 0.82,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(LuxColors.radiusLg),
            color: LuxColors.header,
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(LuxColors.radiusLg),
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (imageUrl.isNotEmpty)
                  LuxNetworkImage(url: imageUrl)
                else
                  ColoredBox(color: LuxColors.header),
                const DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [Color(0x26000000), Color(0xCC000000)],
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      if (subtitle.isNotEmpty)
                        Text(
                          subtitle.toUpperCase(),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.8,
                          ),
                        ),
                      const SizedBox(height: 4),
                      Text(
                        title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                          height: 1.2,
                        ),
                      ),
                      if (body.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          body,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: Color(0xF2FFFFFF),
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ],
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
