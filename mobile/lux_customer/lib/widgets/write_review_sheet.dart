import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'star_rating.dart';

const _maxReviewImages = 4;

Future<Hotel?> showWriteReviewSheet(
  BuildContext context, {
  required Hotel hotel,
}) {
  return showModalBottomSheet<Hotel>(
    context: context,
    isScrollControlled: true,
    backgroundColor: LuxColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
    ),
    builder: (_) => WriteReviewSheet(hotel: hotel),
  );
}

class WriteReviewSheet extends StatefulWidget {
  const WriteReviewSheet({super.key, required this.hotel});
  final Hotel hotel;

  @override
  State<WriteReviewSheet> createState() => _WriteReviewSheetState();
}

class _WriteReviewSheetState extends State<WriteReviewSheet> {
  late int _rating;
  late final TextEditingController _comment;
  late List<String> _images;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _rating = widget.hotel.myRating ?? 0;
    _comment = TextEditingController(text: widget.hotel.myComment ?? '');
    _images = List.of(widget.hotel.myImages);
  }

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  Future<void> _pickPhotos() async {
    if (_images.length >= _maxReviewImages) return;
    final picker = ImagePicker();
    final files = await picker.pickMultiImage(
      imageQuality: 72,
      maxWidth: 1280,
    );
    if (files.isEmpty) return;
    final next = List<String>.of(_images);
    for (final file in files) {
      if (next.length >= _maxReviewImages) break;
      try {
        final bytes = await file.readAsBytes();
        next.add(_toJpegDataUrl(bytes));
      } catch (_) {
        if (mounted) {
          setState(() => _error = context.read<AppState>().t('reviews.photoFail'));
        }
      }
    }
    if (mounted) setState(() => _images = next);
  }

  String _toJpegDataUrl(Uint8List bytes) {
    // image_picker with imageQuality already returns JPEG for most sources.
    final b64 = base64Encode(bytes);
    return 'data:image/jpeg;base64,$b64';
  }

  Future<void> _submit() async {
    final state = context.read<AppState>();
    if (_rating < 1) {
      setState(() => _error = state.t('reviews.needRating'));
      return;
    }
    final comment = _comment.text.trim();
    if (comment.isEmpty) {
      setState(() => _error = state.t('reviews.needComment'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final hotel = await state.submitReview(
        hotelId: widget.hotel.id,
        rating: _rating,
        comment: comment,
        images: _images,
      );
      if (mounted) Navigator.of(context).pop(hotel);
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

    return Padding(
      padding: EdgeInsets.fromLTRB(20, 12, 20, 20 + bottom),
      child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: LuxColors.line,
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              state.t('reviews.write'),
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Text(
              widget.hotel.name,
              style: TextStyle(color: LuxColors.muted),
            ),
            const SizedBox(height: 16),
            Text(
              state.t('reviews.ratePrompt'),
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 8),
            StarRating(
              value: _rating.toDouble(),
              onRate: (v) => setState(() => _rating = v),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _comment,
              maxLines: 4,
              decoration: InputDecoration(
                labelText: state.t('reviews.comment'),
                hintText: state.t('reviews.placeholder'),
                alignLabelWithHint: true,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              state.t('reviews.photos'),
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 4),
            Text(
              state.t('reviews.photoHint'),
              style: TextStyle(fontSize: 12, color: LuxColors.muted),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (var i = 0; i < _images.length; i++)
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: Image.memory(
                          base64Decode(_images[i].split(',').last),
                          width: 72,
                          height: 72,
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => ColoredBox(
                            color: LuxColors.surfaceMuted,
                            child: SizedBox(
                              width: 72,
                              height: 72,
                              child: Icon(Icons.broken_image, color: LuxColors.muted),
                            ),
                          ),
                        ),
                      ),
                      Positioned(
                        right: -6,
                        top: -6,
                        child: IconButton.filled(
                          style: IconButton.styleFrom(
                            backgroundColor: LuxColors.header,
                            foregroundColor: LuxColors.headerInk,
                            padding: const EdgeInsets.all(4),
                            minimumSize: const Size(28, 28),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          onPressed: () => setState(() {
                            _images = [
                              for (var j = 0; j < _images.length; j++)
                                if (j != i) _images[j],
                            ];
                          }),
                          icon: const Icon(Icons.close, size: 14),
                        ),
                      ),
                    ],
                  ),
                if (_images.length < _maxReviewImages)
                  InkWell(
                    onTap: _busy ? null : _pickPhotos,
                    borderRadius: BorderRadius.circular(8),
                    child: Container(
                      width: 72,
                      height: 72,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: LuxColors.line,
                          style: BorderStyle.solid,
                        ),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.add_photo_alternate_outlined, color: LuxColors.muted),
                          const SizedBox(height: 4),
                          Text(
                            state.t('reviews.addPhoto'),
                            style: TextStyle(fontSize: 10, color: LuxColors.muted),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: const TextStyle(color: LuxColors.badge)),
            ],
            const SizedBox(height: 16),
            FilledButton(
              onPressed: _busy ? null : _submit,
              child: Text(_busy ? state.t('reviews.saving') : state.t('reviews.submit')),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }
}
