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
    this.myRating,
    this.myComment,
    this.myImages = const [],
    this.acceptsDelivery = true,
    this.acceptsPickup = true,
    this.acceptsDineIn = true,
    this.deliveryMode = 'both',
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
  final int? myRating;
  final String? myComment;
  final List<String> myImages;
  final bool acceptsDelivery;
  final bool acceptsPickup;
  final bool acceptsDineIn;
  final String deliveryMode;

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
        myRating: (j['myRating'] as num?)?.toInt(),
        myComment: j['myComment'] as String?,
        myImages:
            (j['myImages'] as List?)?.whereType<String>().toList() ?? const [],
        acceptsDelivery: j['acceptsDelivery'] != false,
        acceptsPickup: j['acceptsPickup'] != false,
        acceptsDineIn: j['acceptsDineIn'] != false,
        deliveryMode: (j['deliveryMode'] as String?) ?? 'both',
      );

  Hotel copyWith({
    double? rating,
    int? reviews,
    int? myRating,
    String? myComment,
    List<String>? myImages,
  }) =>
      Hotel(
        id: id,
        name: name,
        description: description,
        image: image,
        address: address,
        comingSoon: comingSoon,
        kind: kind,
        rating: rating ?? this.rating,
        reviews: reviews ?? this.reviews,
        myRating: myRating ?? this.myRating,
        myComment: myComment ?? this.myComment,
        myImages: myImages ?? this.myImages,
        acceptsDelivery: acceptsDelivery,
        acceptsPickup: acceptsPickup,
        acceptsDineIn: acceptsDineIn,
        deliveryMode: deliveryMode,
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
    this.type = 'restaurant',
    this.eventLink,
    this.linkLabel,
    this.href,
  });

  final String id;
  final String hotelId;
  final String title;
  final String body;
  final String image;
  final String? hotelName;
  final String? menuItemId;
  final String? menuItemName;
  /// restaurant | event | menu
  final String type;
  final String? eventLink;
  final String? linkLabel;
  final String? href;

  bool get isEvent => type == 'event' && (eventLink?.trim().isNotEmpty ?? false);

  factory Promotion.fromJson(Map<String, dynamic> j) => Promotion(
        id: j['id'] as String,
        hotelId: (j['hotelId'] as String?) ?? '',
        title: (j['title'] as String?) ?? '',
        body: (j['body'] as String?) ?? '',
        image: (j['image'] as String?) ?? '',
        hotelName: j['hotelName'] as String?,
        menuItemId: j['menuItemId'] as String?,
        menuItemName: j['menuItemName'] as String?,
        type: (j['type'] as String?) ?? 'restaurant',
        eventLink: (j['eventLink'] as String?)?.trim(),
        linkLabel: (j['linkLabel'] as String?)?.trim(),
        href: (j['href'] as String?)?.trim(),
      );
}

class AppNotification {
  AppNotification({
    required this.id,
    required this.key,
    required this.params,
    required this.href,
    required this.kind,
    required this.read,
    required this.createdAt,
  });

  final String id;
  final String key;
  final Map<String, String> params;
  final String href;
  final String kind;
  final bool read;
  final DateTime? createdAt;

  factory AppNotification.fromJson(Map<String, dynamic> j) {
    final raw = j['params'];
    final params = <String, String>{};
    if (raw is Map) {
      for (final e in raw.entries) {
        params['${e.key}'] = '${e.value}';
      }
    }
    return AppNotification(
      id: j['id'] as String,
      key: (j['key'] as String?) ?? '',
      params: params,
      href: (j['href'] as String?) ?? '',
      kind: (j['kind'] as String?) ?? '',
      read: j['read'] == true,
      createdAt: j['createdAt'] != null
          ? DateTime.tryParse(j['createdAt'].toString())
          : null,
    );
  }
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
    this.mine = false,
  });

  final String id;
  final String hotelId;
  final String userName;
  final double rating;
  final String comment;
  final String? hotelName;
  final String? hotelImage;
  final List<String> images;
  final bool mine;

  factory HotelReview.fromJson(Map<String, dynamic> j) => HotelReview(
        id: j['id'] as String,
        hotelId: (j['hotelId'] as String?) ?? '',
        userName: (j['userName'] as String?) ?? '',
        rating: (j['rating'] as num?)?.toDouble() ?? 0,
        comment: (j['comment'] as String?) ?? '',
        hotelName: j['hotelName'] as String?,
        hotelImage: j['hotelImage'] as String?,
        images: (j['images'] as List?)?.whereType<String>().toList() ?? const [],
        mine: j['mine'] == true,
      );
}

/// One restaurant post with all comments underneath (Facebook-style).
class HotelReviewPost {
  HotelReviewPost({
    required this.hotelId,
    required this.name,
    required this.image,
    required this.rating,
    required this.comments,
  });

  final String hotelId;
  final String name;
  final String image;
  final double rating;
  final List<HotelReview> comments;

  int get reviewCount => comments.length;

  List<String> get allPhotos {
    final seen = <String>{};
    final out = <String>[];
    if (image.isNotEmpty) {
      seen.add(image);
      out.add(image);
    }
    for (final c in comments) {
      for (final src in c.images) {
        if (src.isEmpty || seen.contains(src)) continue;
        seen.add(src);
        out.add(src);
      }
    }
    return out;
  }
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
