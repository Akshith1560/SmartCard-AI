/// Immutable domain models for SmartCard AI Mobile.
/// Permanent security invariant: NO CVV, PIN, OTP, or full card PAN fields.

class RecommendationOption {
  final String id;
  final int rank;
  final String railLabel;
  final double instantDiscount;
  final double cashbackAmount;
  final double rewardMonetaryValue;
  final double netBenefit;
  final double finalPayableAmount;
  final String confidenceLevel;
  final String? explanation;
  final String dataSource;

  const RecommendationOption({
    required this.id,
    required this.rank,
    required this.railLabel,
    required this.instantDiscount,
    required this.cashbackAmount,
    required this.rewardMonetaryValue,
    required this.netBenefit,
    required this.finalPayableAmount,
    required this.confidenceLevel,
    this.explanation,
    required this.dataSource,
  });

  factory RecommendationOption.fromJson(Map<String, dynamic> json) {
    return RecommendationOption(
      id: (json['id'] ?? '').toString(),
      rank: int.tryParse((json['rank'] ?? 0).toString()) ?? 0,
      railLabel: (json['rail_label'] ?? 'Recommended Rail').toString(),
      instantDiscount: double.tryParse((json['instant_discount'] ?? 0).toString()) ?? 0.0,
      cashbackAmount: double.tryParse((json['cashback_amount'] ?? 0).toString()) ?? 0.0,
      rewardMonetaryValue: double.tryParse((json['reward_monetary_value'] ?? 0).toString()) ?? 0.0,
      netBenefit: double.tryParse((json['net_benefit'] ?? 0).toString()) ?? 0.0,
      finalPayableAmount: double.tryParse((json['final_payable_amount'] ?? 0).toString()) ?? 0.0,
      confidenceLevel: (json['confidence_level'] ?? 'MEDIUM').toString(),
      explanation: json['explanation']?.toString(),
      dataSource: (json['data_source'] ?? 'SmartCard Verified Database').toString(),
    );
  }
}

class MaskedWalletMethod {
  final String id;
  final String type;
  final String nickname;
  final String? last4;
  final String? network;
  final String? bankName;

  const MaskedWalletMethod({
    required this.id,
    required this.type,
    required this.nickname,
    this.last4,
    this.network,
    this.bankName,
  });

  String get maskedDisplay =>
      last4 != null && last4!.length == 4 ? '•••• $last4' : type.replaceAll('_', ' ');

  factory MaskedWalletMethod.fromJson(Map<String, dynamic> json) {
    final bank = json['bank'] as Map<String, dynamic>?;
    return MaskedWalletMethod(
      id: (json['id'] ?? '').toString(),
      type: (json['type'] ?? 'UPI').toString(),
      nickname: (json['nickname'] ?? 'Payment Method').toString(),
      last4: json['last4']?.toString(),
      network: json['network']?.toString(),
      bankName: bank?['short_name']?.toString() ?? bank?['name']?.toString(),
    );
  }
}

class OfferItem {
  final String id;
  final String title;
  final String offerType;
  final String verificationStatus;
  final String? sourceUrl;

  const OfferItem({
    required this.id,
    required this.title,
    required this.offerType,
    required this.verificationStatus,
    this.sourceUrl,
  });

  factory OfferItem.fromJson(Map<String, dynamic> json) {
    return OfferItem(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      offerType: (json['offer_type'] ?? 'INSTANT_DISCOUNT').toString(),
      verificationStatus: (json['verification_status'] ?? 'UNVERIFIED').toString(),
      sourceUrl: json['source_url']?.toString(),
    );
  }
}
