import 'package:flutter_test/flutter_test.dart';
import 'package:smartcard_mobile/domain/models/payment_models.dart';

void main() {
  test('RecommendationOption parses API JSON accurately', () {
    final opt = RecommendationOption.fromJson({
      'id': 'rec-1',
      'rank': 1,
      'rail_label': 'HDFC Millennia Credit Card',
      'instant_discount': '1500.00',
      'cashback_amount': '0.00',
      'reward_monetary_value': '0.00',
      'net_benefit': '1500.00',
      'final_payable_amount': '23500.00',
      'confidence_level': 'HIGH',
      'data_source': 'SmartCard Verified Database',
    });
    expect(opt.rank, 1);
    expect(opt.netBenefit, 1500.00);
    expect(opt.finalPayableAmount, 23500.00);
  });

  test('MaskedWalletMethod formats masked last4 only', () {
    const pm = MaskedWalletMethod(
      id: 'pm-1',
      type: 'CREDIT_CARD',
      nickname: 'HDFC Millennia',
      last4: '4219',
      network: 'VISA',
    );
    expect(pm.maskedDisplay, '•••• 4219');
  });
}
