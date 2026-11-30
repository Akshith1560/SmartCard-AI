import 'package:flutter/material.dart';
import 'data/repositories/payment_repository.dart';
import 'data/services/smartcard_api_client.dart';
import 'ui/core/theme/smartcard_theme.dart';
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
        appBar: AppBar(
          title: const Text('SmartCard AI', style: TextStyle(fontWeight: FontWeight.w700)),
          actions: [
            IconButton(
              tooltip: 'Toggle Light/Dark Theme',
              icon: Icon(_themeMode == ThemeMode.dark ? Icons.light_mode : Icons.dark_mode),
              onPressed: () {
                setState(() {
                  _themeMode = _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
                });
              },
            ),
          ],
        ),
        body: pages[_tabIndex],
        bottomNavigationBar: NavigationBar(
          selectedIndex: _tabIndex,
          onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.auto_awesome), label: 'Smart Pay'),
            NavigationDestination(icon: Icon(Icons.credit_card), label: 'Wallet'),
            NavigationDestination(icon: Icon(Icons.local_offer), label: 'Offers'),
          ],
        ),
      ),
    );
  }
}
