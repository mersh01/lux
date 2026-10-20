import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api/api_client.dart';
import '../models/models.dart';

class AppState extends ChangeNotifier {
  AppState({required String baseUrl}) : _api = ApiClient(baseUrl: baseUrl);

  final ApiClient _api;
  static const _tokenKey = 'lux_token';

  bool loading = true;
  String? error;
  MeState me = MeState();
  List<Hotel> hotels = [];
  List<MenuItem> menu = [];
  List<MenuItem> popular = [];

  ApiClient get api => _api;
  User? get user => me.user;
  bool get signedIn => me.user != null;
  int get cartCount => me.cart.fold(0, (s, c) => s + c.quantity);
  int get activeOrders => me.activeOrderCount;

  Future<void> bootstrap() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_tokenKey);
      if (saved != null && saved.isNotEmpty) {
        _api.token = saved;
        await refreshMe();
      }
      await Future.wait([loadHotels(), loadPopular()]);
    } catch (e) {
      error = e.toString();
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> _persistToken(String? token) async {
    final prefs = await SharedPreferences.getInstance();
    if (token == null || token.isEmpty) {
      await prefs.remove(_tokenKey);
      _api.token = null;
    } else {
      await prefs.setString(_tokenKey, token);
      _api.token = token;
    }
  }

  void _applyMe(Map<String, dynamic> json) {
    final next = MeState.fromJson(json);
    me = MeState(
      user: next.user,
      cart: next.cart,
      cartTotal: next.cartTotal,
      activeOrderCount: next.activeOrderCount,
      token: next.token ?? me.token,
    );
    if (next.token != null && next.token!.isNotEmpty) {
      _persistToken(next.token);
    }
  }

  Future<void> refreshMe() async {
    final data = await _api.get('/api/auth/me') as Map<String, dynamic>;
    _applyMe(data);
    notifyListeners();
  }

  Future<void> login(String email, String password) async {
    error = null;
    notifyListeners();
    final data = await _api.post('/api/auth/login', body: {
      'email': email.trim(),
      'password': password,
    }) as Map<String, dynamic>;
    _applyMe(data);
    notifyListeners();
  }

  Future<void> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    String address = '',
  }) async {
    error = null;
    notifyListeners();
    final data = await _api.post('/api/auth/register', body: {
      'name': name.trim(),
      'email': email.trim(),
      'phone': phone.trim(),
      'password': password,
      'address': address.trim(),
      'role': 'customer',
    }) as Map<String, dynamic>;
    _applyMe(data);
    notifyListeners();
  }

  Future<void> logout() async {
    try {
      await _api.post('/api/auth/logout');
    } catch (_) {}
    me = MeState();
    await _persistToken(null);
    notifyListeners();
  }

  Future<void> loadHotels() async {
    final data = await _api.get('/api/hotels') as List<dynamic>;
    hotels = data
        .whereType<Map<String, dynamic>>()
        .map(Hotel.fromJson)
        .toList();
    notifyListeners();
  }

  Future<void> loadPopular() async {
    final data =
        await _api.get('/api/menu', query: {'popular': '1'}) as List<dynamic>;
    popular = data
        .whereType<Map<String, dynamic>>()
        .map(MenuItem.fromJson)
        .toList();
    notifyListeners();
  }

  Future<List<MenuItem>> loadMenu(String hotelId) async {
    final data = await _api.get('/api/menu', query: {'hotelId': hotelId})
        as List<dynamic>;
    menu = data
        .whereType<Map<String, dynamic>>()
        .map(MenuItem.fromJson)
        .toList();
    notifyListeners();
    return menu;
  }

  Future<void> toggleLike(MenuItem item) async {
    if (!signedIn) throw ApiException('Please sign in');
    if (!item.liked && !item.canLike) {
      throw ApiException('Order this dish before you can like it.');
    }
    await _api.post('/api/menu/${item.id}/like');
    MenuItem bump(MenuItem m) {
      if (m.id != item.id) return m;
      final nextLiked = !m.liked;
      return m.copyWith(
        liked: nextLiked,
        likes: (m.likes + (nextLiked ? 1 : -1)).clamp(0, 1 << 30),
      );
    }

    popular = popular.map(bump).toList();
    menu = menu.map(bump).toList();
    notifyListeners();
  }

  Future<List<MenuItem>> loadFavorites() async {
    final data = await _api.get('/api/menu') as List<dynamic>;
    return data
        .whereType<Map<String, dynamic>>()
        .map(MenuItem.fromJson)
        .where((m) => m.liked)
        .toList();
  }

  Future<List<HotelReview>> loadReviews() async {
    final data = await _api.get('/api/reviews') as List<dynamic>;
    return data
        .whereType<Map<String, dynamic>>()
        .map(HotelReview.fromJson)
        .toList();
  }

  Future<void> addToCart(String menuItemId, {int quantity = 1}) async {
    final data = await _api.post('/api/cart', body: {
      'menuItemId': menuItemId,
      'quantity': quantity,
    }) as Map<String, dynamic>;
    _applyMe(data);
    notifyListeners();
  }

  Future<void> setCartQty(String menuItemId, int quantity) async {
    final data = await _api.patch('/api/cart/quantity', body: {
      'menuItemId': menuItemId,
      'quantity': quantity,
    }) as Map<String, dynamic>;
    _applyMe(data);
    notifyListeners();
  }

  Future<void> clearCart() async {
    final data = await _api.delete('/api/cart') as Map<String, dynamic>;
    _applyMe(data);
    notifyListeners();
  }

  Future<Map<String, dynamic>> checkout({
    required String type,
    String? address,
    double? lat,
    double? lng,
    String? paymentEmail,
  }) async {
    final data = await _api.post('/api/orders', body: {
      'type': type,
      'address': ?address,
      'lat': ?lat,
      'lng': ?lng,
      'paymentEmail': ?paymentEmail,
      'paymentMethod': 'chapa',
    }) as Map<String, dynamic>;
    if (data['me'] is Map<String, dynamic>) {
      _applyMe(data['me'] as Map<String, dynamic>);
    } else {
      await refreshMe();
    }
    notifyListeners();
    return data;
  }

  Future<List<Order>> loadOrders() async {
    final data = await _api.get('/api/orders') as List<dynamic>;
    return data.whereType<Map<String, dynamic>>().map(Order.fromJson).toList();
  }

  Future<void> updateProfile({
    String? name,
    String? phone,
    String? address,
    double? lat,
    double? lng,
  }) async {
    final data = await _api.patch('/api/auth/me', body: {
      'name': ?name,
      'phone': ?phone,
      'address': ?address,
      'lat': ?lat,
      'lng': ?lng,
    }) as Map<String, dynamic>;
    _applyMe(data);
    notifyListeners();
  }

  String money(num n) => 'ETB ${n.toStringAsFixed(0)}';
}
