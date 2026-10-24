import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

class ApiException implements Exception {
  ApiException(this.message, {this.status});
  final String message;
  final int? status;

  @override
  String toString() => message;
}

class ApiClient {
  ApiClient({
    required this.baseUrl,
    this.token,
    this.timeout = const Duration(seconds: 20),
  });

  final String baseUrl;
  String? token;
  final Duration timeout;

  Uri _uri(String path, [Map<String, String>? query]) {
    final base = baseUrl.replaceAll(RegExp(r'/$'), '');
    final p = path.startsWith('/') ? path : '/$path';
    return Uri.parse('$base$p').replace(queryParameters: query);
  }

  Map<String, String> _headers({bool jsonBody = false}) {
    final h = <String, String>{
      'Accept': 'application/json',
      'X-Lux-Client': 'app',
    };
    if (jsonBody) h['Content-Type'] = 'application/json';
    if (token != null && token!.isNotEmpty) {
      h['Authorization'] = 'Bearer $token';
    }
    return h;
  }

  Future<http.Response> _send(Future<http.Response> request) async {
    try {
      return await request.timeout(timeout);
    } on TimeoutException {
      throw ApiException(
        'Server took too long to respond. Check your connection and try again.',
      );
    }
  }

  Future<dynamic> get(String path, {Map<String, String>? query}) async {
    final res = await _send(http.get(_uri(path, query), headers: _headers()));
    return _decode(res);
  }

  Future<dynamic> post(String path, {Object? body}) async {
    final res = await _send(http.post(
      _uri(path),
      headers: _headers(jsonBody: true),
      body: body == null ? null : jsonEncode(body),
    ));
    return _decode(res);
  }

  Future<dynamic> patch(String path, {Object? body}) async {
    final res = await _send(http.patch(
      _uri(path),
      headers: _headers(jsonBody: true),
      body: body == null ? null : jsonEncode(body),
    ));
    return _decode(res);
  }

  Future<dynamic> delete(String path) async {
    final res = await _send(http.delete(_uri(path), headers: _headers()));
    return _decode(res);
  }

  dynamic _decode(http.Response res) {
    dynamic data;
    if (res.body.isNotEmpty) {
      try {
        data = jsonDecode(res.body);
      } catch (_) {
        data = res.body;
      }
    }
    if (res.statusCode >= 200 && res.statusCode < 300) return data;
    String message = 'Request failed (${res.statusCode})';
    if (data is Map && data['error'] != null) {
      message = data['error'].toString();
    }
    throw ApiException(message, status: res.statusCode);
  }
}
