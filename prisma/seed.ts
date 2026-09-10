import { PrismaClient, type MenuItem } from "../src/generated/prisma";
import bcrypt from "bcryptjs";
import { GINNIR, GINNIR_HOTELS } from "../src/lib/ginnir";

const prisma = new PrismaClient();

const IMG = {
  lounge: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80",
  sewsabi: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&q=80",
  central: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&q=80",
  bole: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80",
  tibs: "https://images.unsplash.com/photo-1604329760661-e91dc6c4f43e?w=800&q=80",
  veg: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=800&q=80",
  kitfo: "https://images.unsplash.com/photo-1529042410759-befb1204b468?w=800&q=80",
  coffee: "https://images.unsplash.com/photo-1511920170033-f8396924c348?w=800&q=80",
  juice: "https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=800&q=80",
  stew: "https://images.unsplash.com/photo-1547592180-85f173990554?w=800&q=80",
  injera: "https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=800&q=80",
  doro: "https://images.unsplash.com/photo-1574484284002-952d92456975?w=800&q=80",
  deluxe: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1200&q=80",
  twin: "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=1200&q=80",
  suite: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&q=80",
  garden: "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=1200&q=80",
  family: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=1200&q=80",
  single: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1200&q=80",
};

type Role = "admin" | "hotel_owner" | "hotel_staff" | "customer" | "delivery";

async function upsertUser(input: {
  email: string;
  name: string;
  password: string;
  role: Role;
  phone?: string;
  address?: string;
  hotelId?: string | null;
  staffRole?: string;
}) {
  const password = await bcrypt.hash(input.password, 10);
  return prisma.user.upsert({
    where: { email: input.email },
    create: {
      name: input.name,
      email: input.email,
      password,
      role: input.role,
      phone: input.phone ?? "",
      address: input.address ?? "",
      hotelId: input.hotelId ?? null,
      staffRole: input.staffRole ?? "",
    },
    update: {
      name: input.name,
      password,
      role: input.role,
      phone: input.phone ?? "",
      address: input.address ?? "",
      staffRole: input.staffRole ?? "",
      ...(input.hotelId !== undefined ? { hotelId: input.hotelId } : {}),
    },
  });
}

async function upsertHotel(input: {
  ownerId: string;
  name: string;
  nameAm: string;
  nameOm: string;
  description: string;
  descriptionAm: string;
  descriptionOm: string;
  image: string;
    address: string;
  packaging: string;
  kind: string;
  lat: number;
  lng: number;
}) {
  const existing = await prisma.hotel.findFirst({
    where: { ownerId: input.ownerId, name: input.name },
  });
  const data = {
    nameAm: input.nameAm,
    nameOm: input.nameOm,
    description: input.description,
    descriptionAm: input.descriptionAm,
    descriptionOm: input.descriptionOm,
    image: input.image,
    address: input.address,
    lat: input.lat,
    lng: input.lng,
    packaging: input.packaging,
    kind: input.kind,
  };
  if (existing) {
    return prisma.hotel.update({ where: { id: existing.id }, data });
  }
  return prisma.hotel.create({
    data: { ...data, name: input.name, ownerId: input.ownerId },
  });
}

async function upsertDish(
  hotelId: string,
  dish: {
    name: string;
    nameAm: string;
    nameOm: string;
    price: number;
    category: string;
    image: string;
    description: string;
    descriptionAm: string;
    descriptionOm: string;
  },
) {
  const existing = await prisma.menuItem.findFirst({
    where: { hotelId, name: dish.name },
  });
  if (existing) {
    return prisma.menuItem.update({ where: { id: existing.id }, data: dish });
  }
  return prisma.menuItem.create({ data: { hotelId, ...dish } });
}

async function upsertRoom(
  hotelId: string,
  room: { number: string; type: string; status: string; price: number; capacity: number; image: string },
) {
  const { image, ...fields } = room;
  const saved = await prisma.room.upsert({
    where: { hotelId_number: { hotelId, number: room.number } },
    create: { hotelId, ...fields },
    update: { type: room.type, status: room.status, price: room.price, capacity: room.capacity },
  });
  await prisma.$executeRaw`UPDATE "Room" SET image = ${image} WHERE id = ${saved.id}`;
  return saved;
}

async function main() {
  await prisma.order.updateMany({
    where: { status: "pending_payment" },
    data: { status: "pending" },
  });

  const admin = await upsertUser({
    email: "admin@lux.app",
    name: "Lux Admin",
    password: "admin123",
    role: "admin",
    phone: "+251911000001",
  });

  const dawit = await upsertUser({
    email: "dawit@hotel.et",
    name: "Dawit Bekele",
    password: "owner123",
    role: "hotel_owner",
    phone: "+251911234567",
  });
  const saba = await upsertUser({
    email: "saba@hotel.et",
    name: "Saba Hailu",
    password: "owner123",
    role: "hotel_owner",
    phone: "+251922111222",
  });
  const yonas = await upsertUser({
    email: "yonas@hotel.et",
    name: "Yonas Alemu",
    password: "owner123",
    role: "hotel_owner",
    phone: "+251933444555",
  });
  const selam = await upsertUser({
    email: "selam@hotel.et",
    name: "Selam Getachew",
    password: "owner123",
    role: "hotel_owner",
    phone: "+251944666777",
  });

  const meron = await upsertUser({
    email: "meron@lux.app",
    name: "Meron Abebe",
    password: "customer123",
    role: "customer",
    phone: "+251911888999",
    address: GINNIR.address,
  });
  const kidus = await upsertUser({
    email: "kidus@lux.app",
    name: "Kidus Tesfaye",
    password: "customer123",
    role: "customer",
    phone: "+251912000111",
    address: GINNIR.address,
  });
  const rider = await upsertUser({
    email: "rider@lux.app",
    name: "Abel Girma",
    password: "rider123",
    role: "delivery",
    phone: "+251910555444",
    address: GINNIR.address,
  });
  await upsertUser({
    email: "abdi@lux.app",
    name: "Abdi Hassan",
    password: "rider123",
    role: "delivery",
    phone: "+251911222333",
  });

  const teachers = await upsertHotel({
    ownerId: dawit.id,
    name: "Teacher's Lounge",
    nameAm: "ቲቸርስ ላውንጅ",
    nameOm: "Laawunjii Barsiisaa",
    description: "Neighborhood kitchen in Ginnir with tibs, firfir, and strong buna.",
    descriptionAm: "በጊኒር ያለ የሰፈር ኩሽና፤ ጥብስ፣ ፍርፍር እና ጠንካራ ቡና።",
    descriptionOm: "Kuushinaa olla Ginnir; tibsii, firfirii fi bunaa cimaa.",
    image: IMG.lounge,
    address: GINNIR_HOTELS["Teacher's Lounge"].address,
    lat: GINNIR_HOTELS["Teacher's Lounge"].lat,
    lng: GINNIR_HOTELS["Teacher's Lounge"].lng,
    packaging: "Paper box + banana leaf",
    kind: "both",
  });
  const sewsabi = await upsertHotel({
    ownerId: saba.id,
    name: "Sew Sabi",
    nameAm: "ሰው ሳቢ",
    nameOm: "Sew Saabii",
    description: "Fasting platters, kitfo, and fresh juices in Ginnir.",
    descriptionAm: "የጾም ምግብ፣ ክትፎ እና ትኩስ ጁስ በጊኒር።",
    descriptionOm: "Nyaata soomaa, kitfoo fi juusii haarawaa Ginnir keessa.",
    image: IMG.sewsabi,
    address: GINNIR_HOTELS["Sew Sabi"].address,
    lat: GINNIR_HOTELS["Sew Sabi"].lat,
    lng: GINNIR_HOTELS["Sew Sabi"].lng,
    packaging: "Eco box",
    kind: "restaurant",
  });
  const central = await upsertHotel({
    ownerId: yonas.id,
    name: "Central",
    nameAm: "ሴንትራል",
    nameOm: "Sentiraal",
    description: "Classic Ethiopian dishes in Ginnir, open late.",
    descriptionAm: "በጊኒር ክላሲክ የኢትዮጵያ ምግቦች፤ እስከ ማታ ክፍት።",
    descriptionOm: "Nyaata Itoophiyaa durii Ginnir keessa; hanga halkanitti banaa.",
    image: IMG.central,
    address: GINNIR_HOTELS.Central.address,
    lat: GINNIR_HOTELS.Central.lat,
    lng: GINNIR_HOTELS.Central.lng,
    packaging: "Not specified",
    kind: "restaurant",
  });
  const boleGarden = await upsertHotel({
    ownerId: selam.id,
    name: "Bole Garden Inn",
    nameAm: "ቦሌ ጋርደን ኢን",
    nameOm: "Bolee Gaardeen Inn",
    description: "Rooms plus a garden kitchen in Ginnir serving doro and breakfast.",
    descriptionAm: "በጊኒር ክፍሎች እና የአትክልት ኩሽና፤ ዶሮ ወጥ እና ቁርስ።",
    descriptionOm: "Kutaa fi kuushinaa dirree Ginnir keessa; watii lukkuu fi ciree.",
    image: IMG.bole,
    address: GINNIR_HOTELS["Bole Garden Inn"].address,
    lat: GINNIR_HOTELS["Bole Garden Inn"].lat,
    lng: GINNIR_HOTELS["Bole Garden Inn"].lng,
    packaging: "Hotel takeaway bag",
    kind: "both",
  });

  await prisma.user.update({ where: { id: dawit.id }, data: { hotelId: teachers.id } });
  await prisma.user.update({ where: { id: saba.id }, data: { hotelId: sewsabi.id } });
  await prisma.user.update({ where: { id: yonas.id }, data: { hotelId: central.id } });
  await prisma.user.update({ where: { id: selam.id }, data: { hotelId: boleGarden.id } });

  const helen = await upsertUser({
    email: "helen@hotel.et",
    name: "Helen Tadesse",
    password: "staff123",
    role: "hotel_staff",
    phone: "+251911777666",
    hotelId: teachers.id,
    staffRole: "general",
  });
  await upsertUser({
    email: "chef@hotel.et",
    name: "Chef Mulu",
    password: "staff123",
    role: "hotel_staff",
    phone: "+251911888777",
    hotelId: sewsabi.id,
    staffRole: "chef",
  });
  await upsertUser({
    email: "house.rider@hotel.et",
    name: "In-house Rider",
    password: "rider123",
    role: "delivery",
    phone: "+251910111222",
    address: GINNIR.address,
    hotelId: sewsabi.id,
    staffRole: "rider",
  });
  void helen;
  void admin;

  const dishes = [
    {
      hotelId: teachers.id,
      name: "Tibs firfir",
      nameAm: "ጥብስ ፍርፍር",
      nameOm: "Tibsii firfirii",
      price: 280,
      category: "Regular",
      image: IMG.tibs,
      description: "Sautéed beef tossed with injera, berbere, and clarified butter.",
      descriptionAm: "የበሬ ሥጋ በእንጀራ፣ በርበሬ እና ቅቤ የተጠበሰ።",
      descriptionOm: "Foon loonii injeraa, barbaree fi dhadhaa waliin qophaa'e.",
    },
    {
      hotelId: teachers.id,
      name: "Vegetable with egg",
      nameAm: "አትክልት በእንቁላል",
      nameOm: "Atakiltii fi hanqaaquu",
      price: 190,
      category: "Regular",
      image: IMG.veg,
      description: "Seasonal vegetables with a fried egg, served with injera.",
      descriptionAm: "የወቅቱ አትክልት ከተጠበሰ እንቁላል ጋር በእንጀራ።",
      descriptionOm: "Kuduraa yeroo hanqaaquu waliin injeraa irratti.",
    },
    {
      hotelId: teachers.id,
      name: "Buna",
      nameAm: "ቡና",
      nameOm: "Bunaa",
      price: 45,
      category: "Beverages",
      image: IMG.coffee,
      description: "Traditional Ethiopian coffee, roasted and poured at the table.",
      descriptionAm: "ባህላዊ የኢትዮጵያ ቡና፤ በጠረጴዛ ላይ የሚፈስ።",
      descriptionOm: "Bunaa aadaa Itoophiyaa; minjaala irratti dhangala'a.",
    },
    {
      hotelId: sewsabi.id,
      name: "Kitfo",
      nameAm: "ክትፎ",
      nameOm: "Kitfoo",
      price: 420,
      category: "Regular",
      image: IMG.kitfo,
      description: "Minced beef with mitmita and niter kibbeh, served with kocho.",
      descriptionAm: "የተፈጨ ሥጋ በሚጥሚጣ እና ቅቤ፤ ከቆጮ ጋር።",
      descriptionOm: "Foon caccabsaa mitmitaa fi dhadhaa waliin; qocoo waliin kenname.",
    },
    {
      hotelId: sewsabi.id,
      name: "Shiro",
      nameAm: "ሽሮ",
      nameOm: "Shiroo",
      price: 160,
      category: "Fasting",
      image: IMG.stew,
      description: "Chickpea stew simmered with garlic, onion, and berbere.",
      descriptionAm: "የሽምብራ ወጥ በነጭ ሽንኩርት፣ ሽንኩርት እና በርበሬ።",
      descriptionOm: "Watii shumburaa qullubbii adi, qullubbii fi barbaree waliin.",
    },
    {
      hotelId: sewsabi.id,
      name: "Mango juice",
      nameAm: "ማንጎ ጁስ",
      nameOm: "Juuusii maangoo",
      price: 80,
      category: "Beverages",
      image: IMG.juice,
      description: "Fresh mango blended with a splash of lime.",
      descriptionAm: "ትኩስ ማንጎ ከሎሚ ጋር።",
      descriptionOm: "Maangoo haarawaa loomii waliin mixuun.",
    },
    {
      hotelId: central.id,
      name: "Dulet",
      nameAm: "ዱለት",
      nameOm: "Duuleetii",
      price: 250,
      category: "Regular",
      image: IMG.tibs,
      description: "Minced organ meat with chili, onion, and injera.",
      descriptionAm: "የተፈጨ የአካል ክፍል ሥጋ በቃሪያ እና ሽንኩርት።",
      descriptionOm: "Foon qaamaa caccabsaa qariyaa fi qullubbii waliin.",
    },
    {
      hotelId: central.id,
      name: "Fasting platter",
      nameAm: "የጾም ጥምር",
      nameOm: "Nyaata soomaa",
      price: 220,
      category: "Fasting",
      image: IMG.injera,
      description: "Lentils, cabbage, potato, and beet on injera.",
      descriptionAm: "ምስር፣ ጎመን፣ ድንች እና ቀይ ሥር በእንጀራ።",
      descriptionOm: "Miserii, raafuu, dinnicha fi beetii injeraa irratti.",
    },
    {
      hotelId: boleGarden.id,
      name: "Doro wat",
      nameAm: "ዶሮ ወጥ",
      nameOm: "Watii lukkuu",
      price: 380,
      category: "Regular",
      image: IMG.doro,
      description: "Chicken stewed in berbere with a boiled egg.",
      descriptionAm: "ዶሮ በበርበሬ ከተቀቀለ እንቁላል ጋር።",
      descriptionOm: "Lukkuu barbaree keessatti; hanqaaquu danfisuun.",
    },
    {
      hotelId: boleGarden.id,
      name: "Breakfast injera",
      nameAm: "የቁርስ እንጀራ",
      nameOm: "Injeraa ciree",
      price: 140,
      category: "Regular",
      image: IMG.injera,
      description: "Scrambled eggs and firfir for morning service.",
      descriptionAm: "የተደበለቀ እንቁላል እና ፍርፍር ለቁርስ።",
      descriptionOm: "Hanqaaquu fi firfirii tajaajila ganamaa.",
    },
  ];

  const savedDishes: MenuItem[] = [];
  for (const dish of dishes) {
    const { hotelId, ...rest } = dish;
    savedDishes.push(await upsertDish(hotelId, rest));
  }

  await upsertRoom(teachers.id, {
    number: "101",
    type: "Deluxe",
    status: "available",
    price: 1800,
    capacity: 2,
    image: IMG.deluxe,
  });
  await upsertRoom(teachers.id, {
    number: "102",
    type: "Twin",
    status: "occupied",
    price: 1500,
    capacity: 2,
    image: IMG.twin,
  });
  await upsertRoom(teachers.id, {
    number: "201",
    type: "Suite",
    status: "cleaning",
    price: 2800,
    capacity: 3,
    image: IMG.suite,
  });
  await upsertRoom(boleGarden.id, {
    number: "1",
    type: "Garden double",
    status: "available",
    price: 2200,
    capacity: 2,
    image: IMG.garden,
  });
  await upsertRoom(boleGarden.id, {
    number: "2",
    type: "Family",
    status: "available",
    price: 3200,
    capacity: 4,
    image: IMG.family,
  });
  await upsertRoom(boleGarden.id, {
    number: "3",
    type: "Single",
    status: "maintenance",
    price: 1100,
    capacity: 1,
    image: IMG.single,
  });

  const tibs = savedDishes.find((d) => d.name === "Tibs firfir")!;
  const buna = savedDishes.find((d) => d.name === "Buna")!;
  const kitfo = savedDishes.find((d) => d.name === "Kitfo")!;
  const juice = savedDishes.find((d) => d.name === "Mango juice")!;
  const doro = savedDishes.find((d) => d.name === "Doro wat")!;
  const shiro = savedDishes.find((d) => d.name === "Shiro")!;

  async function seedOrder(input: {
    number: number;
    hotelId: string;
    customerId: string;
    riderId?: string | null;
    status: string;
    type: string;
    address: string;
    paymentMethod?: string;
    paymentStatus?: string;
    items: { dish: (typeof savedDishes)[number]; quantity: number }[];
  }) {
    const total = input.items.reduce((sum, line) => sum + line.dish.price * line.quantity, 0);
    const paymentMethod = input.paymentMethod ?? "cash";
    const paymentStatus = input.paymentStatus ?? (input.status === "completed" ? "paid" : "unpaid");
    const now = new Date();
    const timestamps = {
      preparingAt: ["preparing", "ready", "delivering", "completed"].includes(input.status) ? now : null,
      readyAt: ["ready", "delivering", "completed"].includes(input.status) ? now : null,
      deliveringAt: input.status === "delivering" || (input.status === "completed" && input.type === "delivery") ? now : null,
      completedAt: input.status === "completed" ? now : null,
      paidAt: paymentStatus === "paid" ? now : null,
    };
    const existing = await prisma.order.findUnique({ where: { number: input.number } });
    if (existing) {
      await prisma.order.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          riderId: input.riderId ?? null,
          address: input.address,
          total,
          paymentMethod,
          paymentStatus,
          ...timestamps,
        },
      });
      return existing;
    }
    return prisma.order.create({
      data: {
        number: input.number,
        hotelId: input.hotelId,
        customerId: input.customerId,
        riderId: input.riderId ?? null,
        status: input.status,
        type: input.type,
        address: input.address,
        total,
        paymentMethod,
        paymentStatus,
        ...timestamps,
        items: {
          create: input.items.map((line) => ({
            menuItemId: line.dish.id,
            name: line.dish.name,
            nameAm: line.dish.nameAm,
            nameOm: line.dish.nameOm,
            quantity: line.quantity,
            price: line.dish.price,
          })),
        },
        events: {
          create: {
            event: "created",
            toStatus: input.status,
            actorRole: "seed",
          },
        },
      },
    });
  }

  await seedOrder({
    number: 101,
    hotelId: teachers.id,
    customerId: meron.id,
    status: "completed",
    type: "delivery",
    address: meron.address,
    riderId: rider.id,
    items: [
      { dish: tibs, quantity: 1 },
      { dish: buna, quantity: 2 },
    ],
  });
  await seedOrder({
    number: 102,
    hotelId: sewsabi.id,
    customerId: meron.id,
    status: "preparing",
    type: "delivery",
    address: meron.address,
    items: [
      { dish: kitfo, quantity: 1 },
      { dish: juice, quantity: 1 },
    ],
  });
  await seedOrder({
    number: 103,
    hotelId: boleGarden.id,
    customerId: kidus.id,
    status: "ready",
    type: "delivery",
    address: kidus.address,
    items: [{ dish: doro, quantity: 1 }],
  });
  await seedOrder({
    number: 104,
    hotelId: sewsabi.id,
    customerId: kidus.id,
    riderId: rider.id,
    status: "delivering",
    type: "delivery",
    address: kidus.address,
    items: [{ dish: shiro, quantity: 2 }],
  });
  await seedOrder({
    number: 105,
    hotelId: teachers.id,
    customerId: meron.id,
    status: "pending",
    type: "pickup",
    address: "",
    items: [{ dish: buna, quantity: 1 }],
  });

  async function upsertPromo(hotelId: string, title: string, data: {
    titleAm: string;
    titleOm: string;
    body: string;
    bodyAm: string;
    bodyOm: string;
    image: string;
  }) {
    const startsAt = new Date();
    const endsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const payload = { ...data, startsAt, endsAt, active: true };
    const existing = await prisma.promotion.findFirst({ where: { hotelId, title } });
    if (existing) {
      return prisma.promotion.update({ where: { id: existing.id }, data: payload });
    }
    return prisma.promotion.create({ data: { hotelId, title, ...payload } });
  }

  await upsertPromo(teachers.id, "Lunch tibs combo", {
    titleAm: "የምሳ ጥብስ ኮምቦ",
    titleOm: "Combo tibsii sa'aatii nyaataa",
    body: "Tibs firfir plus buna, weekday lunch only.",
    bodyAm: "ጥብስ ፍርፍር ከቡና ጋር፤ የሳምንቱ ቀን ምሳ ብቻ።",
    bodyOm: "Tibsii firfirii bunaa waliin; nyaata guyyaa torbee qofa.",
    image: IMG.tibs,
  });
  await upsertPromo(sewsabi.id, "Fasting platter 15% off", {
    titleAm: "የጾም ምግብ 15% ቅናሽ",
    titleOm: "Nyaata soomaa 15% hir'ina",
    body: "Shiro and juice together this week.",
    bodyAm: "ሽሮ እና ጁስ በዚህ ሳምንት አብረው።",
    bodyOm: "Shiroo fi juusii torbee kana waliin.",
    image: IMG.stew,
  });

  await prisma.review.upsert({
    where: { hotelId_userId: { hotelId: teachers.id, userId: meron.id } },
    create: { hotelId: teachers.id, userId: meron.id, rating: 5, comment: "Tibs firfir was excellent." },
    update: { rating: 5, comment: "Tibs firfir was excellent." },
  });
  await prisma.review.upsert({
    where: { hotelId_userId: { hotelId: sewsabi.id, userId: kidus.id } },
    create: { hotelId: sewsabi.id, userId: kidus.id, rating: 4, comment: "Shiro was rich and spicy." },
    update: { rating: 4, comment: "Shiro was rich and spicy." },
  });

  await prisma.menuLike.upsert({
    where: { userId_menuItemId: { userId: meron.id, menuItemId: tibs.id } },
    create: { userId: meron.id, menuItemId: tibs.id },
    update: {},
  });
  await prisma.menuLike.upsert({
    where: { userId_menuItemId: { userId: meron.id, menuItemId: kitfo.id } },
    create: { userId: meron.id, menuItemId: kitfo.id },
    update: {},
  });

  await prisma.cartItem.upsert({
    where: { userId_menuItemId: { userId: meron.id, menuItemId: juice.id } },
    create: { userId: meron.id, menuItemId: juice.id, quantity: 1 },
    update: { quantity: 1 },
  });

  const room101 = await prisma.room.findUnique({
    where: { hotelId_number: { hotelId: teachers.id, number: "101" } },
  });
  if (room101) {
    const existingBooking = await prisma.booking.findFirst({
      where: { roomId: room101.id, guestName: "Meron Abebe" },
    });
    if (!existingBooking) {
      await prisma.booking.create({
        data: {
          hotelId: teachers.id,
          roomId: room101.id,
          guestName: meron.name,
          guestPhone: meron.phone,
          checkIn: "2026-09-12",
          checkOut: "2026-09-14",
          status: "confirmed",
          nights: 2,
          total: room101.price * 2,
        },
      });
    }
  }

  await prisma.user.update({
    where: { id: meron.id },
    data: { lat: 7.141, lng: 40.71 },
  });
  await prisma.user.update({
    where: { id: kidus.id },
    data: { lat: 7.137, lng: 40.713 },
  });
  await prisma.user.update({
    where: { id: rider.id },
    data: { lat: GINNIR.lat, lng: GINNIR.lng },
  });

  const lux = await upsertUser({
    email: "lux@lux.app",
    name: "Lux Demo",
    password: "lux123",
    role: "admin",
    phone: "+251900000000",
    address: GINNIR.address,
    hotelId: teachers.id,
  });
  await prisma.user.update({
    where: { id: lux.id },
    data: { lat: GINNIR.lat, lng: GINNIR.lng },
  });

  const settings = {
    claimRangeKm: "15",
    cityRadiusKm: "40",
    riderPayMin: "35",
    riderPayPercent: "12",
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }

  async function upsertTable(hotelId: string, label: string, token: string) {
    const existing = await prisma.diningTable.findFirst({ where: { hotelId, label } });
    if (existing) return existing;
    return prisma.diningTable.create({ data: { hotelId, label, token, active: true } });
  }
  await upsertTable(sewsabi.id, "Table 1", "sewsabi-table-1");
  await upsertTable(sewsabi.id, "Table 2", "sewsabi-table-2");
  await upsertTable(central.id, "Window 4", "central-window-4");

  console.log("Seeded Lux demo data (EN / አማርኛ / Afaan Oromoo).");
  console.log("Accounts:");
  console.log("  lux@lux.app / lux123     (ALL ROLES — switch after sign in)");
  console.log("  admin@lux.app / admin123");
  console.log("  dawit@hotel.et / owner123  (Teacher's Lounge)");
  console.log("  saba@hotel.et / owner123   (Sew Sabi)");
  console.log("  yonas@hotel.et / owner123  (Central)");
  console.log("  selam@hotel.et / owner123  (Bole Garden Inn)");
  console.log("  helen@hotel.et / staff123");
  console.log("  chef@hotel.et / staff123   (Sew Sabi chef)");
  console.log("  house.rider@hotel.et / rider123 (Sew Sabi rider)");
  console.log("  QR: /q/sewsabi-table-1");
  console.log("  meron@lux.app / customer123");
  console.log("  kidus@lux.app / customer123");
  console.log("  rider@lux.app / rider123");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
