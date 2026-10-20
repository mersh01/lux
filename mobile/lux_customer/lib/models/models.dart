class User {
  User({
    required this.id,
    required this.name,
    required this.email,
    required this.phone,
    required this.address,
    required this.role,
    this.lat,
    this.lng,
  });

  final String id;
  final String name;
  final String email;
  final String phone;
  final String address;
  final String role;
  final double? lat;
  final double? lng;

  factory User.fromJson(Map<String, dynamic> j) => User(
        id: j['id'] as String,
        name: (j['name'] as String?) ?? '',
        email: (j['email'] as String?) ?? '',
        phone: (j['phone'] as String?) ?? '',
        address: (j['address'] as String?) ?? '',
        role: (j['role'] as String?) ?? 'customer',
        lat: (j['lat'] as num?)?.toDouble(),
        lng: (j['lng'] as num?)?.toDouble(),
      );

  bool get isGuest => email.endsWith('@guest.lux');
}

class Hotel {
  Hotel({
    required this.id,
    required this.name,
    required this.description,
    required this.image,
    required this.address,
    required this.comingSoon,
    this.kind = 'both',
    this.rating,
    this.reviews = 0,
    this.acceptsDelivery = true,
    this.acceptsPickup = true,
    this.acceptsDineIn = true,
  });

  final String id;
  final String name;
  final String description;
  final String image;
  final String address;
  final bool comingSoon;
  final String kind;
  final double? rating;
  final int reviews;
  final bool acceptsDelivery;
  final bool acceptsPickup;
  final bool acceptsDineIn;

  factory Hotel.fromJson(Map<String, dynamic> j) => Hotel(
        id: j['id'] as String,
        name: (j['name'] as String?) ?? '',
        description: (j['description'] as String?) ?? '',
        image: (j['image'] as String?) ?? '',
        address: (j['address'] as String?) ?? '',
        comingSoon: j['comingSoon'] == true,
        kind: (j['kind'] as String?) ?? 'both',
        rating: (j['rating'] as num?)?.toDouble() ??
            (j['avgRating'] as num?)?.toDouble(),
        reviews: (j['reviews'] as num?)?.toInt() ?? 0,
        acceptsDelivery: j['acceptsDelivery'] != false,
        acceptsPickup: j['acceptsPickup'] != false,
        acceptsDineIn: j['acceptsDineIn'] != false,
      );
}

class MenuItem {
  MenuItem({
    required this.id,
    required this.hotelId,
    required this.name,
    required this.description,
    required this.price,
    required this.image,
    this.hotelName,
    this.liked = false,
    this.canLike = true,
    this.likes = 0,
    this.category,
  });

  final String id;
  final String hotelId;
  final String name;
  final String description;
  final double price;
  final String image;
  final String? hotelName;
  final bool liked;
  final bool canLike;
  final int likes;
  final String? category;

  factory MenuItem.fromJson(Map<String, dynamic> j) {
    final hotel = j['hotel'];
    return MenuItem(
      id: j['id'] as String,
      hotelId: (j['hotelId'] as String?) ?? '',
      name: (j['name'] as String?) ?? '',
      description: (j['description'] as String?) ?? '',
      price: (j['price'] as num?)?.toDouble() ?? 0,
      image: (j['image'] as String?) ?? '',
      hotelName: hotel is Map
          ? (hotel['name'] as String?)
          : j['hotelName'] as String?,
      liked: j['liked'] == true,
      canLike: j['canLike'] != false,
      likes: (j['likes'] as num?)?.toInt() ?? 0,
      category: j['category'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'hotelId': hotelId,
        'name': name,
        'description': description,
        'price': price,
        'image': image,
        'hotelName': hotelName,
        'liked': liked,
        'canLike': canLike,
        'likes': likes,
        'category': category,
      };

  MenuItem copyWith({bool? liked, int? likes}) => MenuItem(
        id: id,
        hotelId: hotelId,
        name: name,
        description: description,
        price: price,
        image: image,
        hotelName: hotelName,
        liked: liked ?? this.liked,
        canLike: canLike,
        likes: likes ?? this.likes,
        category: category,
      );
}

class CartLine {
  CartLine({
    required this.menuItemId,
    required this.quantity,
    required this.item,
    this.acceptsDelivery = true,
    this.acceptsPickup = true,
    this.acceptsDineIn = true,
    this.deliveryMode,
  });

  final String menuItemId;
  final int quantity;
  final MenuItem item;
  final bool acceptsDelivery;
  final bool acceptsPickup;
  final bool acceptsDineIn;
  final String? deliveryMode;

  factory CartLine.fromJson(Map<String, dynamic> j) {
    final itemJson = j['item'] as Map<String, dynamic>? ?? j;
    return CartLine(
      menuItemId:
          (j['menuItemId'] as String?) ?? (itemJson['id'] as String?) ?? '',
      quantity: (j['quantity'] as num?)?.toInt() ?? 1,
      item: MenuItem.fromJson(itemJson),
      acceptsDelivery: j['acceptsDelivery'] != false,
      acceptsPickup: j['acceptsPickup'] != false,
      acceptsDineIn: j['acceptsDineIn'] != false,
      deliveryMode: j['deliveryMode'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        'menuItemId': menuItemId,
        'quantity': quantity,
        'item': item.toJson(),
        'acceptsDelivery': acceptsDelivery,
        'acceptsPickup': acceptsPickup,
        'acceptsDineIn': acceptsDineIn,
        'deliveryMode': deliveryMode,
      };

  CartLine copyWith({int? quantity}) => CartLine(
        menuItemId: menuItemId,
        quantity: quantity ?? this.quantity,
        item: item,
        acceptsDelivery: acceptsDelivery,
        acceptsPickup: acceptsPickup,
        acceptsDineIn: acceptsDineIn,
        deliveryMode: deliveryMode,
      );

  double get lineTotal => item.price * quantity;
}

class OrderItem {
  OrderItem({
    required this.name,
    required this.quantity,
    required this.price,
  });

  final String name;
  final int quantity;
  final double price;

  factory OrderItem.fromJson(Map<String, dynamic> j) => OrderItem(
        name: (j['name'] as String?) ?? '',
        quantity: (j['quantity'] as num?)?.toInt() ?? 1,
        price: (j['price'] as num?)?.toDouble() ?? 0,
      );
}

class Order {
  Order({
    required this.id,
    required this.number,
    required this.status,
    required this.type,
    required this.total,
    required this.paymentStatus,
    required this.items,
    this.hotelName,
    this.deliveryFee = 0,
    this.address = '',
    this.createdAt,
  });

  final String id;
  final int number;
  final String status;
  final String type;
  final double total;
  final double deliveryFee;
  final String paymentStatus;
  final String address;
  final String? hotelName;
  final DateTime? createdAt;
  final List<OrderItem> items;

  factory Order.fromJson(Map<String, dynamic> j) {
    final hotel = j['hotel'];
    final itemsRaw = j['items'];
    return Order(
      id: j['id'] as String,
      number: (j['number'] as num?)?.toInt() ?? 0,
      status: (j['status'] as String?) ?? '',
      type: (j['type'] as String?) ?? 'delivery',
      total: (j['total'] as num?)?.toDouble() ?? 0,
      deliveryFee: (j['deliveryFee'] as num?)?.toDouble() ?? 0,
      paymentStatus: (j['paymentStatus'] as String?) ?? '',
      address: (j['address'] as String?) ?? '',
      hotelName: hotel is Map ? hotel['name'] as String? : null,
      createdAt: j['createdAt'] != null
          ? DateTime.tryParse(j['createdAt'].toString())
          : null,
      items: itemsRaw is List
          ? itemsRaw
              .whereType<Map<String, dynamic>>()
              .map(OrderItem.fromJson)
              .toList()
          : const [],
    );
  }

  bool get awaitingPayment =>
      status == 'pending_payment' || paymentStatus == 'pending';
}

class Promotion {
  Promotion({
    required this.id,
    required this.hotelId,
    required this.title,
    required this.body,
    required this.image,
    this.hotelName,
    this.menuItemId,
    this.menuItemName,
  });

  final String id;
  final String hotelId;
  final String title;
  final String body;
  final String image;
  final String? hotelName;
  final String? menuItemId;
  final String? menuItemName;

  factory Promotion.fromJson(Map<String, dynamic> j) => Promotion(
        id: j['id'] as String,
        hotelId: (j['hotelId'] as String?) ?? '',
        title: (j['title'] as String?) ?? '',
        body: (j['body'] as String?) ?? '',
        image: (j['image'] as String?) ?? '',
        hotelName: j['hotelName'] as String?,
        menuItemId: j['menuItemId'] as String?,
        menuItemName: j['menuItemName'] as String?,
      );
}

class HotelReview {
  HotelReview({
    required this.id,
    required this.hotelId,
    required this.userName,
    required this.rating,
    required this.comment,
    this.hotelName,
    this.hotelImage,
    this.images = const [],
  });

  final String id;
  final String hotelId;
  final String userName;
  final double rating;
  final String comment;
  final String? hotelName;
  final String? hotelImage;
  final List<String> images;

  factory HotelReview.fromJson(Map<String, dynamic> j) => HotelReview(
        id: j['id'] as String,
        hotelId: (j['hotelId'] as String?) ?? '',
        userName: (j['userName'] as String?) ?? '',
        rating: (j['rating'] as num?)?.toDouble() ?? 0,
        comment: (j['comment'] as String?) ?? '',
        hotelName: j['hotelName'] as String?,
        hotelImage: j['hotelImage'] as String?,
        images: (j['images'] as List?)?.whereType<String>().toList() ?? const [],
      );
}

class MeState {
  MeState({
    this.user,
    this.cart = const [],
    this.cartTotal = 0,
    this.activeOrderCount = 0,
    this.token,
  });

  final User? user;
  final List<CartLine> cart;
  final double cartTotal;
  final int activeOrderCount;
  final String? token;

  factory MeState.fromJson(Map<String, dynamic> j) {
    final cartRaw = j['cart'];
    return MeState(
      user: j['user'] is Map<String, dynamic>
          ? User.fromJson(j['user'] as Map<String, dynamic>)
          : null,
      cart: cartRaw is List
          ? cartRaw
              .whereType<Map<String, dynamic>>()
              .map(CartLine.fromJson)
              .toList()
          : const [],
      cartTotal: (j['cartTotal'] as num?)?.toDouble() ?? 0,
      activeOrderCount: (j['activeOrderCount'] as num?)?.toInt() ?? 0,
      token: j['token'] as String?,
    );
  }
}
