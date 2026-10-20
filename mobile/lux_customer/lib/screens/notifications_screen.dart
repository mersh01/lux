import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<AppNotification> _items = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await context.read<AppState>().loadNotifications();
      if (mounted) setState(() => _items = list);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _text(AppState state, AppNotification item) {
    return state.t(item.key, item.params);
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();

    return Scaffold(
      backgroundColor: LuxColors.bg,
      appBar: AppBar(
        title: Text(state.t('notify.title')),
        actions: [
          if (_items.isNotEmpty)
            TextButton(
              onPressed: () async {
                await state.markAllNotificationsRead();
                await _load();
              },
              child: Text(state.t('notify.markAll')),
            ),
        ],
      ),
      body: RefreshIndicator(
        color: LuxColors.primary,
        onRefresh: _load,
        child: _loading && _items.isEmpty
            ? ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                children: const [
                  SizedBox(height: 160),
                  Center(child: CircularProgressIndicator()),
                ],
              )
            : _error != null
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    children: [
                      Padding(
                        padding: const EdgeInsets.all(24),
                        child: Text(_error!, style: TextStyle(color: LuxColors.badge)),
                      ),
                    ],
                  )
                : _items.isEmpty
                    ? ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        children: [
                          const SizedBox(height: 120),
                          Center(
                            child: Text(
                              state.t('notify.empty'),
                              style: TextStyle(color: LuxColors.muted),
                            ),
                          ),
                        ],
                      )
                    : ListView.separated(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                        itemCount: _items.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (context, i) {
                          final item = _items[i];
                          final when = item.createdAt != null
                              ? DateFormat.MMMd().add_jm().format(item.createdAt!.toLocal())
                              : '';
                          return Material(
                            color: LuxColors.surface,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(LuxColors.radiusMd),
                              side: BorderSide(color: LuxColors.line),
                            ),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(LuxColors.radiusMd),
                              onTap: () async {
                                if (!item.read) {
                                  await state.markNotificationRead(item.id);
                                  setState(() {
                                    _items = [
                                      for (final n in _items)
                                        if (n.id == item.id)
                                          AppNotification(
                                            id: n.id,
                                            key: n.key,
                                            params: n.params,
                                            href: n.href,
                                            kind: n.kind,
                                            read: true,
                                            createdAt: n.createdAt,
                                          )
                                        else
                                          n,
                                    ];
                                  });
                                }
                              },
                              child: Opacity(
                                opacity: item.read ? 0.65 : 1,
                                child: Padding(
                                  padding: const EdgeInsets.all(14),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        _text(state, item),
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w600,
                                          fontSize: 14,
                                        ),
                                      ),
                                      if (when.isNotEmpty) ...[
                                        const SizedBox(height: 6),
                                        Text(
                                          when,
                                          style: TextStyle(
                                            color: LuxColors.muted,
                                            fontSize: 12,
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          );
                        },
                      ),
      ),
    );
  }
}
