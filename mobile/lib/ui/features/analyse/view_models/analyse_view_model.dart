import 'package:flutter/foundation.dart';
import '../../../data/repositories/payment_repository.dart';
import '../../../domain/models/payment_models.dart';

class AnalyseViewModel extends ChangeNotifier {
  AnalyseViewModel({required PaymentRepository repository}) : _repo = repository;

  final PaymentRepository _repo;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  bool _usedOfflineFallback = false;
  bool get usedOfflineFallback => _usedOfflineFallback;

  List<RecommendationOption> _options = const [];
  List<RecommendationOption> get options => _options;

  Future<void> runAnalysis({
    required double amount,
    required String merchant,
    String? category,
  }) async {
    _isLoading = true;
    notifyListeners();
    try {
      final (recs, offline) = await _repo.analysePurchase(
        amount: amount,
        merchantName: merchant,
        category: category,
      );
      _options = recs;
      _usedOfflineFallback = offline;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }
}
