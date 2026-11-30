import 'dart:convert';
import 'package:http/http.dart' as http;

/// Stateless REST API service targeting the SmartCard FastAPI backend.
class SmartcardApiClient {
  SmartcardApiClient({String? baseUrl, http.Client? client})
      : baseUrl = baseUrl ??
            const String.fromEnvironment(
              'API_BASE_URL',
              defaultValue: 'http://10.0.2.2:8000',
            ),
        _http = client ?? http.Client();

  final String baseUrl;
  final http.Client _http;
  String? _accessToken;

  void setAccessToken(String? token) {
    _accessToken = token;
  }

  Map<String, String> _headers() {
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (_accessToken != null && _accessToken!.isNotEmpty) {
      headers['Authorization'] = 'Bearer $_accessToken';
    }
    return headers;
  }

  Future<Map<String, dynamic>> postRecommendationQuery({
    required double amount,
    String? merchantName,
    String? category,
  }) async {
    final uri = Uri.parse('$baseUrl/api/v1/recommendations/query');
    final res = await _http.post(
      uri,
      headers: _headers(),
      body: jsonEncode({
        'amount': amount,
        if (merchantName != null && merchantName.isNotEmpty) 'merchant_name': merchantName,
        if (category != null && category.isNotEmpty) 'category': category,
      }),
    );
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception('API error ${res.statusCode}: ${res.body}');
    }
    return jsonDecode(res.body) as Map<String, dynamic>;
  }

  Future<List<dynamic>> fetchPaymentMethods() async {
    final uri = Uri.parse('$baseUrl/api/v1/payment-methods');
    final res = await _http.get(uri, headers: _headers());
    if (res.statusCode != 200) {
      throw Exception('Failed to load wallet (${res.statusCode})');
    }
    return jsonDecode(res.body) as List<dynamic>;
  }

  Future<Map<String, dynamic>> fetchOffers() async {
    final uri = Uri.parse('$baseUrl/api/v1/offers?limit=25');
    final res = await _http.get(uri, headers: _headers());
    if (res.statusCode != 200) {
      throw Exception('Failed to load offers (${res.statusCode})');
    }
    return jsonDecode(res.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> syncCheckpoint({
    required String deviceId,
    required String platform,
  }) async {
    final uri = Uri.parse('$baseUrl/api/v1/ecosystem-ai/sync/checkpoint');
    final res = await _http.post(
      uri,
      headers: _headers(),
      body: jsonEncode({'device_id': deviceId, 'platform': platform}),
    );
    if (res.statusCode != 200) {
      throw Exception('Sync checkpoint failed (${res.statusCode})');
    }
    return jsonDecode(res.body) as Map<String, dynamic>;
  }
}
