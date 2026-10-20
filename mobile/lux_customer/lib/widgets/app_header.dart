import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../screens/profile_screen.dart';
import '../theme.dart';

/// Shared top bar: LX · Delivering to / Hi name · profile — shown on every main tab.
class LuxAppHeader extends StatelessWidget {
  const LuxAppHeader({super.key});

  void _openProfile(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const ProfileScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final userName = context.watch<AppState>().user?.name;
    final first = userName?.trim().split(RegExp(r'\s+')).first;
    final subtitle =
        (first != null && first.isNotEmpty) ? 'Hi $first' : 'Set your location';

    return Container(
      color: LuxColors.header,
      padding: const EdgeInsets.fromLTRB(16, 8, 12, 12),
      child: Row(
        children: [
          GestureDetector(
            onTap: () => _openProfile(context),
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
                  subtitle,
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
            onPressed: () => _openProfile(context),
            icon: const Icon(Icons.person_outline, color: LuxColors.headerInk),
          ),
        ],
      ),
    );
  }
}
