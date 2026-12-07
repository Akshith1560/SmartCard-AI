import 'package:flutter/material.dart';
import 'data/repositories/payment_repository.dart';
import 'data/services/smartcard_api_client.dart';
import 'ui/core/theme/smartcard_theme.dart';
import 'ui/core/widgets/smartcard_glass_surface.dart';
import 'ui/features/analyse/view_models/analyse_view_model.dart';
import 'ui/features/analyse/views/analyse_view.dart';
import 'ui/features/offers/views/offers_view.dart';
import 'ui/features/wallet/views/wallet_view.dart';

void main() {
  final apiClient = SmartcardApiClient();
  final repo = PaymentRepository(apiClient: apiClient);
  runApp(SmartCardMobileApp(repository: repo));
}

class SmartCardMobileApp extends StatefulWidget {
  const SmartCardMobileApp({super.key, required this.repository});

  final PaymentRepository repository;

  @override
  State<SmartCardMobileApp> createState() => _SmartCardMobileAppState();
}

class _SmartCardMobileAppState extends State<SmartCardMobileApp> {
  ThemeMode _themeMode = ThemeMode.system;
  int _tabIndex = 0;
  late final AnalyseViewModel _analyseVm = AnalyseViewModel(repository: widget.repository);

  static const _destinations = [
    (label: 'Smart Pay', icon: Icons.auto_awesome_rounded),
    (label: 'Wallet', icon: Icons.account_balance_wallet_rounded),
    (label: 'Offers', icon: Icons.local_offer_rounded),
  ];

  @override
  Widget build(BuildContext context) {
    final pages = [
      AnalyseView(viewModel: _analyseVm),
      WalletView(repository: widget.repository),
      OffersView(repository: widget.repository),
    ];

    return MaterialApp(
      title: 'SmartCard AI',
      debugShowCheckedModeBanner: false,
      theme: SmartCardTheme.light(),
      darkTheme: SmartCardTheme.dark(),
      themeMode: _themeMode,
      home: Scaffold(
        body: DecoratedBox(
          decoration: BoxDecoration(
            color: Theme.of(context).scaffoldBackgroundColor,
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: Theme.of(context).brightness == Brightness.dark
                  ? const [Color(0xFF12141A), Color(0xFF090A0D), Color(0xFF11121A)]
                  : const [Color(0xFFF8F9FD), Color(0xFFF0F2F8), Color(0xFFE8EDF7)],
            ),
          ),
          child: Column(
            children: [
              SafeArea(
                bottom: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                  child: SmartCardGlassSurface(
                    borderRadius: 20,
                    padding: const EdgeInsets.fromLTRB(16, 7, 7, 7),
                    child: Row(
                      children: [
                        Container(
                          width: 34,
                          height: 34,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(11),
                            gradient: const LinearGradient(
                              colors: [Color(0xFF54B8FF), Color(0xFF3778F6), Color(0xFF775CE8)],
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                            ),
                            boxShadow: [
                              BoxShadow(color: SmartCardTheme.primaryIndigo.withValues(alpha: 0.28), blurRadius: 12, offset: const Offset(0, 4)),
                            ],
                          ),
                          child: const Icon(Icons.auto_awesome_rounded, color: Colors.white, size: 19),
                        ),
                        const SizedBox(width: 11),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('SmartCard AI', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.3)),
                              Text(_destinations[_tabIndex].label, style: Theme.of(context).textTheme.labelSmall?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: 'Toggle Light/Dark Theme',
                          onPressed: () => setState(() {
                            _themeMode = _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
                          }),
                          icon: Icon(_themeMode == ThemeMode.dark ? Icons.light_mode_rounded : Icons.dark_mode_rounded),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Expanded(child: pages[_tabIndex]),
              SafeArea(
                top: false,
                minimum: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                child: SmartCardGlassSurface(
                  borderRadius: 28,
                  padding: const EdgeInsets.all(5),
                  child: Row(
                    children: List.generate(_destinations.length, (index) {
                      final destination = _destinations[index];
                      final selected = _tabIndex == index;
                      final color = selected
                          ? Theme.of(context).colorScheme.primary
                          : Theme.of(context).colorScheme.onSurfaceVariant;
                      return Expanded(
                        child: Semantics(
                          button: true,
                          selected: selected,
                          label: destination.label,
                          child: Padding(
                            padding: const EdgeInsets.all(2),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 260),
                              curve: Curves.easeOutCubic,
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(22),
                                gradient: selected
                                    ? LinearGradient(
                                        begin: Alignment.topCenter,
                                        end: Alignment.bottomCenter,
                                        colors: Theme.of(context).brightness == Brightness.dark
                                            ? [Colors.white.withValues(alpha: 0.19), Colors.white.withValues(alpha: 0.07)]
                                            : [Colors.white.withValues(alpha: 0.94), Colors.white.withValues(alpha: 0.58)],
                                      )
                                    : null,
                                border: selected ? Border.all(color: Colors.white.withValues(alpha: Theme.of(context).brightness == Brightness.dark ? 0.26 : 0.9)) : null,
                                boxShadow: selected
                                    ? [BoxShadow(color: Colors.black.withValues(alpha: 0.10), blurRadius: 9, offset: const Offset(0, 3))]
                                    : null,
                              ),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(22),
                                onTap: () => setState(() => _tabIndex = index),
                                child: SizedBox(
                                  height: 54,
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Icon(destination.icon, size: 20, color: color),
                                      const SizedBox(height: 3),
                                      Text(destination.label, style: Theme.of(context).textTheme.labelSmall?.copyWith(color: color, fontWeight: selected ? FontWeight.w700 : FontWeight.w500)),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      );
                    }),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
