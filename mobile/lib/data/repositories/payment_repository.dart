import '../services/smartcard_api_client.dart';
import '../../domain/models/payment_models.dart';

/// Repository abstracting live FastAPI backend calls with transparent offline fallback.
class PaymentRepository {
  PaymentRepository({required SmartcardApiClient apiClient}) : _api = apiClient;

  final SmartcardApiClient _api;

  Future<(List<RecommendationOption>, bool)> analysePurchase({
    required double amount,
    String? merchantName,
    String? category,
  }) async {
    try {
      final data = await _api.postRecommendationQuery(
        amount: amount,
        merchantName: merchantName,
        category: category,
      );
      final rawList = (data['recommendations'] as List<dynamic>? ?? const []);
      return (
        rawList
            .map((e) => RecommendationOption.fromJson(e as Map<String, dynamic>))
            .toList(),
        false,
      );
    } catch (_) {
      // Honest offline demo fallback when local API server is unreachable
      return (
        [
          RecommendationOption(
            id: 'offline-demo-1',
            rank: 1,
            railLabel: 'UPI / RuPay Direct Rail (Offline Preview)',
            instantDiscount: 0.0,
            cashbackAmount: amount >= 500 ? 25.0 : 0.0,
            rewardMonetaryValue: 0.0,
            netBenefit: amount >= 500 ? 25.0 : 0.0,
            finalPayableAmount: amount,
            confidenceLevel: 'LOW',
            explanation: 'Offline preview: connect FastAPI server for live deterministic offers.',
            dataSource: 'Offline Fallback Preview',
          ),
        ],
        true,
      );
    }
  }

  Future<List<MaskedWalletMethod>> getWallet() async {
    try {
      final list = await _api.fetchPaymentMethods();
      return list
          .map((e) => MaskedWalletMethod.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (_) {
      return const [
        MaskedWalletMethod(
          id: 'demo-hdfc',
          type: 'CREDIT_CARD',
          nickname: 'HDFC Millennia (Demo)',
          last4: '4219',
          network: 'VISA',
          bankName: 'HDFC',
        ),
        MaskedWalletMethod(
          id: 'demo-upi',
          type: 'UPI',
          nickname: 'Primary UPI ID (Demo)',
          network: 'RUPAY',
          bankName: 'SBI',
        ),
      ];
    }
  }

  Future<List<OfferItem>> getOffers() async {
    try {
      final data = await _api.fetchOffers();
      final items = (data['items'] as List<dynamic>? ?? const []);
      return items
          .map((e) => OfferItem.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (_) {
      return const [
        OfferItem(
          id: 'demo-offer-1',
          title: 'HDFC Millennia 10% Instant Discount on Amazon Electronics',
          offerType: 'INSTANT_DISCOUNT',
          verificationStatus: 'VERIFIED',
          sourceUrl: 'https://www.hdfcbank.com',
        ),
      ];
    }
  }
}
