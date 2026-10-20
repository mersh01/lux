import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../l10n/app_strings.dart';
import '../screens/notifications_screen.dart';
import '../screens/profile_screen.dart';
import '../state/app_state.dart';
import '../theme.dart';

/// Shared top bar: LX · Delivering to / Hi name · language · theme · notify · profile
class LuxAppHeader extends StatelessWidget {
  const LuxAppHeader({super.key});

  void _openProfile(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const ProfileScreen()),
    );
  }

  void _openNotifications(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const NotificationsScreen()),
    );
  }

  Future<void> _pickLanguage(BuildContext context, AppState state) async {
    final next = await showModalBottomSheet<AppLocale>(
      context: context,
      backgroundColor: LuxColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) {
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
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
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    state.t('profile.language'),
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                ),
              ),
              for (final code in AppStrings.locales)
                ListTile(
                  title: Text(AppStrings.localeLabel(code)),
                  trailing: code == state.locale
                      ? Icon(Icons.check, color: LuxColors.primary)
                      : null,
                  onTap: () => Navigator.pop(ctx, code),
                ),
              const SizedBox(height: 8),
            ],
          ),
        );
      },
    );
    if (next != null) await state.setLocale(next);
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final userName = state.user?.name;
    final first = userName?.trim().split(RegExp(r'\s+')).first;
    final subtitle = (first != null && first.isNotEmpty)
        ? state.t('header.hi', {'name': first})
        : state.t('header.setLocation');
    final unread = state.unreadNotifications;

    return Container(
      color: LuxColors.header,
      padding: const EdgeInsets.fromLTRB(16, 8, 2, 12),
      child: Row(
        children: [
          GestureDetector(
            onTap: () => _openProfile(context),
            child: Text(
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
                Text(
                  state.t('header.delivering'),
                  style: TextStyle(
                    fontSize: 10,
                    letterSpacing: 1.2,
                    color: LuxColors.headerInk.withValues(alpha: 0.55),
                    fontWeight: FontWeight.w600,
                  ),
                ),
                Text(
                  subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: LuxColors.headerInk,
                    fontWeight: FontWeight.w500,
                    fontSize: 14,
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: state.t('profile.language'),
            visualDensity: VisualDensity.compact,
            onPressed: () => _pickLanguage(context, state),
            icon: Icon(Icons.language, color: LuxColors.headerInk),
          ),
          IconButton(
            tooltip: state.t('profile.darkMode'),
            visualDensity: VisualDensity.compact,
            onPressed: () => state.setDarkMode(!state.darkMode),
            icon: Icon(
              state.darkMode ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
              color: LuxColors.headerInk,
            ),
          ),
          IconButton(
            visualDensity: VisualDensity.compact,
            onPressed: () => _openNotifications(context),
            icon: Badge(
              isLabelVisible: unread > 0,
              label: Text(
                unread > 9 ? '9+' : '$unread',
                style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700),
              ),
              backgroundColor: LuxColors.primary,
              textColor: LuxColors.primaryInk,
              child: Icon(Icons.notifications_outlined, color: LuxColors.headerInk),
            ),
          ),
          IconButton(
            visualDensity: VisualDensity.compact,
            onPressed: () => _openProfile(context),
            icon: Icon(Icons.person_outline, color: LuxColors.headerInk),
          ),
        ],
      ),
    );
  }
}
