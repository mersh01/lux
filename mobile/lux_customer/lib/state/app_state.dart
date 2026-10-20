import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api/api_client.dart';
import '../models/models.dart';

class AppState extends ChangeNotifier {
  AppState({required String baseUrl}) : _api = ApiClient(baseUrl: baseUrl);

  final ApiClient _api;
  static const _tokenKey = 'lux_token';
  static const _cartKey = 'lux_local_cart';

  bool loading = true;
  String? error;
  MeState me = MeState();
  List<Hotel> hotels = [];
  List<MenuItem> menu = [];
  List<MenuItem> popular = [];
  List<Promotion> promotions = [];
  List<CartLine> _localCart = [];

  ApiClient get api => _api;
  User? get user => me.user;
  bool get signedIn => me.user != null;
  int get cartCount => _localCart.fold(0, (s, c) => s + c.quantity);
  int get activeOrders => me.activeOrderCount;
  List<CartLine> get cart => List.unmodifiable(_localCart);
  double get cartTotal =>
      _localCart.fold<double>(0, (s, line) => s + line.lineTotal);

  Future<void> bootstrap() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      await _loadLocalCart();
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_tokenKey);
      if (saved != null && saved.isNotEmpty) {
        _api.token = saved;
        try {
          await refreshMe();
        } catch (_) {
          // Stale token / offline — show login gate.
          await _persistToken(null);
          me = MeState(cart: List.of(_localCart), cartTotal: cartTotal);
        }
      }
      // Main catalog only after a signed-in session.
      if (me.user != null) {
        await Future.wait([loadHotels(), loadPopular(), loadPromotions()]);
      }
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

  Future<void> _loadLocalCart() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_cartKey);
    if (raw == null || raw.isEmpty) {
      _localCart = [];
      _syncMeCart();
      return;
    }
    try {
      final decoded = jsonDecode(raw);
      if (decoded is List) {
        _localCart = decoded
            .whereType<Map<String, dynamic>>()
            .map(CartLine.fromJson)
            .where((l) => l.menuItemId.isNotEmpty && l.quantity > 0)
            .toList();
      } else {
        _localCart = [];
      }
    } catch (_) {
      _localCart = [];
    }
    _syncMeCart();
  }

  Future<void> _saveLocalCart() async {
    final prefs = await SharedPreferences.getInstance();
    final payload = jsonEncode(_localCart.map((l) => l.toJson()).toList());
    await prefs.setString(_cartKey, payload);
  }

  void _syncMeCart() {
    me = MeState(
      user: me.user,
      cart: List.of(_localCart),
      cartTotal: cartTotal,
      activeOrderCount: me.activeOrderCount,
      token: me.token,
    );
  }

  void _applyMe(Map<String, dynamic> json) {
    final next = MeState.fromJson(json);
    // Keep local cart — never replace it with the server cart.
    me = MeState(
      user: next.user,
      cart: List.of(_localCart),
      cartTotal: cartTotal,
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
    await Future.wait([loadHotels(), loadPopular(), loadPromotions()]);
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
    await Future.wait([loadHotels(), loadPopular(), loadPromotions()]);
  }

  Future<void> logout() async {
    try {
      await _api.post('/api/auth/logout');
    } catch (_) {}
    me = MeState(
      cart: List.of(_localCart),
      cartTotal: cartTotal,
    );
    hotels = [];
    popular = [];
    promotions = [];
    menu = [];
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

  Future<void> loadPromotions() async {
    final data = await _api.get('/api/promotions') as List<dynamic>;
    promotions = data
        .whereType<Map<String, dynamic>>()
        .map(Promotion.fromJson)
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

  /// Local-only cart — no network. Works while signed out.
  Future<void> addToCart(MenuItem item, {int quantity = 1}) async {
    if (quantity <= 0) return;
    final i = _localCart.indexWhere((l) => l.menuItemId == item.id);
    if (i >= 0) {
      final line = _localCart[i];
      _localCart = [
        ..._localCart.sublist(0, i),
        line.copyWith(quantity: line.quantity + quantity),
        ..._localCart.sublist(i + 1),
      ];
    } else {
      _localCart = [
        ..._localCart,
        CartLine(
          menuItemId: item.id,
          quantity: quantity,
          item: item,
          acceptsDelivery: true,
          acceptsPickup: true,
          acceptsDineIn: true,
        ),
      ];
    }
    _syncMeCart();
    notifyListeners();
    await _saveLocalCart();
  }

  Future<void> setCartQty(String menuItemId, int quantity) async {
    if (quantity <= 0) {
      _localCart = _localCart.where((l) => l.menuItemId != menuItemId).toList();
    } else {
      _localCart = _localCart
          .map((l) => l.menuItemId == menuItemId ? l.copyWith(quantity: quantity) : l)
          .toList();
    }
    _syncMeCart();
    notifyListeners();
    await _saveLocalCart();
  }

  Future<void> clearCart() async {
    _localCart = [];
    _syncMeCart();
    notifyListeners();
    await _saveLocalCart();
  }

  Future<Map<String, dynamic>> checkout({
    required String type,
    String? address,
    double? lat,
    double? lng,
    String? paymentEmail,
  }) async {
    if (_localCart.isEmpty) throw ApiException('Cart is empty');
    final data = await _api.post('/api/orders', body: {
      'type': type,
      'address': ?address,
      'lat': ?lat,
      'lng': ?lng,
      'paymentEmail': ?paymentEmail,
      'paymentMethod': 'chapa',
      'items': _localCart
          .map((l) => {
                'menuItemId': l.menuItemId,
                'quantity': l.quantity,
              })
          .toList(),
    }) as Map<String, dynamic>;
    await clearCart();
    if (data['me'] is Map<String, dynamic>) {
      _applyMe(data['me'] as Map<String, dynamic>);
    } else if (signedIn) {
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
