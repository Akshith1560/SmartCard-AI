import 'package:flutter/material.dart';
import '../../../data/repositories/payment_repository.dart';
import '../../../domain/models/payment_models.dart';

class WalletView extends StatelessWidget {
  const WalletView({super.key, required this.repository});

  final PaymentRepository repository;

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<MaskedWalletMethod>>(
      future: repository.getWallet(),
      builder: (context, snapshot) {
        if (!snapshot.hasData) {
          return const Center(child: CircularProgressIndicator());
        }
        final items = snapshot.data!;
        return ListView(
          padding: const EdgeInsets.all(16),
          children: [
            const Text(
              'Zero sensitive storage: CVV, PIN, OTP and full card numbers are never stored.',
              style: TextStyle(fontSize: 12, color: Colors.grey),
            ),
            const SizedBox(height: 12),
            ...items.map((pm) => Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: ListTile(
                    leading: const Icon(Icons.credit_card),
                    title: Text(pm.nickname, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('${pm.bankName ?? 'Rail'} • ${pm.maskedDisplay}'),
                    trailing: Chip(label: Text(pm.network ?? pm.type)),
                  ),
                )),
          ],
        );
      },
    );
  }
}
