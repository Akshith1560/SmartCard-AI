import 'package:flutter/material.dart';
import '../../../data/repositories/payment_repository.dart';
import '../../../domain/models/payment_models.dart';

class OffersView extends StatelessWidget {
  const OffersView({super.key, required this.repository});

  final PaymentRepository repository;

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<OfferItem>>(
      future: repository.getOffers(),
      builder: (context, snapshot) {
        if (!snapshot.hasData) {
          return const Center(child: CircularProgressIndicator());
        }
        final items = snapshot.data!;
        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: items.length,
          itemBuilder: (context, idx) {
            final offer = items[idx];
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                title: Text(offer.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text('${offer.offerType} • ${offer.sourceUrl ?? "Verified Directory"}'),
                trailing: Chip(label: Text(offer.verificationStatus)),
              ),
            );
          },
        );
      },
    );
  }
}
