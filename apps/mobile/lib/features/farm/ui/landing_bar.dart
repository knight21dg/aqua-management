import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme.dart';
import '../../../core/water.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session_controller.dart';
import '../../auth/domain/session_state.dart';
import '../data/workspace.dart';
import 'notifications_screen.dart';
import 'profile_screen.dart';

/// The top of the first page of every role: who is signed in, for which
/// company, and a bell with how many things need a look.
class LandingBar extends ConsumerWidget implements PreferredSizeWidget {
  const LandingBar({
    super.key,
    required this.ws,
    required this.company,
    required this.onOpenTasks,
    required this.onSignOut,
    this.joined = false,
  });

  final Workspace ws;
  final String company;
  final VoidCallback onOpenTasks;
  final SignOut onSignOut;

  /// The page goes on with the same colour, so no round corners.
  final bool joined;

  static const _height = 84.0;

  @override
  Size get preferredSize => const Size.fromHeight(_height);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final theme = Theme.of(context).textTheme;
    final person = ref.watch(sessionProvider.select(personOf));
    final hour = ws.repo.now().hour;
    final greeting = hour < 12
        ? text.goodMorning
        : hour < 17
        ? text.goodAfternoon
        : text.goodEvening;
    final demo = ws.sync == null;
    final count = notices(context, ws).length;
    void open(Widget screen) {
      HapticFeedback.selectionClick();
      Navigator.of(
        context,
      ).push(MaterialPageRoute<void>(builder: (_) => screen));
    }

    return AppBar(
      toolbarHeight: _height,
      automaticallyImplyLeading: false,
      titleSpacing: 12,
      clipBehavior: Clip.antiAlias,
      shape: joined
          ? null
          : const RoundedRectangleBorder(
              borderRadius: BorderRadius.vertical(bottom: Radius.circular(20)),
            ),
      flexibleSpace: DecoratedBox(
        decoration: const BoxDecoration(gradient: Aqua.header),
        child: WaterMotion(waves: !joined, bubbles: 7),
      ),
      title: InkWell(
        key: const Key('profile'),
        borderRadius: BorderRadius.circular(Aqua.radius),
        onTap: () =>
            open(ProfileScreen(ws: ws, company: company, onSignOut: onSignOut)),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
          child: Row(
            children: [
              Avatar(name: person.name),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // The demo has no person, only a farm.
                    Text(
                      demo ? greeting : '$greeting · $company',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.titleSmall?.copyWith(color: Colors.white),
                    ),
                    Text(
                      demo ? company : person.name ?? text.addYourName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.titleLarge?.copyWith(color: Colors.white),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      actions: [
        IconButton(
          key: const Key('bell'),
          iconSize: 28,
          tooltip: text.notifications,
          onPressed: () =>
              open(NotificationsScreen(ws: ws, onOpenTasks: onOpenTasks)),
          icon: Badge(
            isLabelVisible: count > 0,
            label: Text('$count'),
            backgroundColor: Theme.of(context).colorScheme.error,
            child: Icon(
              count > 0 ? Icons.notifications_active : Icons.notifications,
            ),
          ),
        ),
        const SizedBox(width: 8),
      ],
    );
  }
}
