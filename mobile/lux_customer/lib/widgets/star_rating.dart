import 'package:flutter/material.dart';

import '../theme.dart';

class StarRating extends StatelessWidget {
  const StarRating({
    super.key,
    required this.value,
    this.size = 28,
    this.onRate,
    this.readOnly = false,
  });

  final double value;
  final double size;
  final ValueChanged<int>? onRate;
  final bool readOnly;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var star = 1; star <= 5; star++)
          InkWell(
            onTap: readOnly || onRate == null ? null : () => onRate!(star),
            borderRadius: BorderRadius.circular(999),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 2),
              child: Icon(
                star <= value.round()
                    ? Icons.star
                    : (star - 0.5 <= value ? Icons.star_half : Icons.star_border),
                size: size,
                color: LuxColors.star,
              ),
            ),
          ),
      ],
    );
  }
}
