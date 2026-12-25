import { PrismaClient, RoleName } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

interface MenuSeedItem {
  sku: string;
  name: string;
  category: string;
  price: string;
  unitName?: string;
}

const MCZ_CATEGORIES: Array<{ name: string; description: string }> = [
  { name: "Soda Pop", description: "Refreshing flavoured sodas (₹30 & ₹40)" },
  { name: "Ice Slush", description: "Chilled crushed ice slushies" },
  { name: "Mojito", description: "MCZ Signature mojitos" },
  { name: "Pulpy Soda", description: "Fruit pulp sodas" },
  { name: "Mocktails & Shots", description: "3 Layer Mocktails, Shots, and Mojito Slush" },
  { name: "Milk Shake", description: "Classic, Fruit, and Nut milk shakes" },
  { name: "Special & Thick Shake", description: "MCZ Special, Choco, Fruit, and Nut thick shakes" },
  { name: "Cold Coffee", description: "Chilled coffee varieties" },
  { name: "Waffles", description: "Classic & MCZ Signature waffles" },
  { name: "Hot Brownie", description: "Warm brownies & ice cream add-on" },
  { name: "Softy & Combos", description: "Softy cones, waffle/brownie combos, and packs" },
];

const MCZ_MENU_ITEMS: MenuSeedItem[] = [
  // ==========================================
  // BOARD 1 OF 3 — DRINKS
  // ==========================================
  // Soda Pop (₹30)
  { sku: "MCZ-SP-ORANGE", name: "Orange Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-LITCHI", name: "Litchi Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-LIMKA", name: "Limka Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-GUAVA", name: "Guava Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-PINEAPPLE", name: "Pineapple Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-KACHIKERI", name: "Kachi Keri Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-GREENAPPLE", name: "Green Apple Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-BLUEBERRY", name: "Blueberry Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-CRANBERRY", name: "Cranberry Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-STRAWBERRY", name: "Strawberry Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-KALAKHATTA", name: "Kala Khatta Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-JEERAMASALA", name: "Jeera Masala Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  { sku: "MCZ-SP-LIMBU", name: "Limbu Soda Pop", category: "Soda Pop", price: "30.00", unitName: "glass" },
  // Soda Pop (₹40)
  { sku: "MCZ-SP-PUDINASWEET", name: "Pudina Sweet Soda Pop", category: "Soda Pop", price: "40.00", unitName: "glass" },
  { sku: "MCZ-SP-PUDINASALTED", name: "Pudina Salted Soda Pop", category: "Soda Pop", price: "40.00", unitName: "glass" },
  { sku: "MCZ-SP-3COLOUR", name: "3 Colour Soda Pop", category: "Soda Pop", price: "40.00", unitName: "glass" },
  { sku: "MCZ-SP-LEMON", name: "Lemon Soda Pop", category: "Soda Pop", price: "40.00", unitName: "glass" },
  { sku: "MCZ-SP-MASALA", name: "Masala Any Soda", category: "Soda Pop", price: "40.00", unitName: "glass" },

  // Ice Slush (₹50)
  { sku: "MCZ-IS-ORANGE", name: "Orange Ice Slush", category: "Ice Slush", price: "50.00", unitName: "glass" },
  { sku: "MCZ-IS-GUAVA", name: "Guava Ice Slush", category: "Ice Slush", price: "50.00", unitName: "glass" },
  { sku: "MCZ-IS-MIXBERRY", name: "Mix Berry Ice Slush", category: "Ice Slush", price: "50.00", unitName: "glass" },
  { sku: "MCZ-IS-CRANBERRY", name: "Cranberry Ice Slush", category: "Ice Slush", price: "50.00", unitName: "glass" },
  { sku: "MCZ-IS-BLUEBERRY", name: "Blueberry Ice Slush", category: "Ice Slush", price: "50.00", unitName: "glass" },
  { sku: "MCZ-IS-KALAKHATTA", name: "Kala Khatta Ice Slush", category: "Ice Slush", price: "50.00", unitName: "glass" },
  { sku: "MCZ-IS-GREENMANGO", name: "Green Mango Ice Slush", category: "Ice Slush", price: "50.00", unitName: "glass" },
  { sku: "MCZ-IS-BLACKCURRANT", name: "Black Currant Ice Slush", category: "Ice Slush", price: "50.00", unitName: "glass" },
  { sku: "MCZ-IS-JAMUN", name: "Jamun Ice Slush", category: "Ice Slush", price: "50.00", unitName: "glass" },

  // Mojito (₹70)
  { sku: "MCZ-MJ-MINT", name: "Mint Mojito", category: "Mojito", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MJ-VIRGIN", name: "Virgin Mojito", category: "Mojito", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MJ-GUAVA", name: "Guava Mojito", category: "Mojito", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MJ-BLUEBERRY", name: "Blueberry Mojito", category: "Mojito", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MJ-GREENAPPLE", name: "Green Apple Mojito", category: "Mojito", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MJ-CRANBERRY", name: "Cranberry Mojito", category: "Mojito", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MJ-POMEGRANATE", name: "Pomegranate Mojito", category: "Mojito", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MJ-WATERMELON", name: "Watermelon Mojito", category: "Mojito", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MJ-MIXBERRY", name: "Mix Berry Mojito", category: "Mojito", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MJ-JAMUN", name: "Jamun Mojito", category: "Mojito", price: "70.00", unitName: "glass" },

  // Pulpy Soda (₹50)
  { sku: "MCZ-PS-MANGO", name: "Mango Pulpy Soda", category: "Pulpy Soda", price: "50.00", unitName: "glass" },
  { sku: "MCZ-PS-ORANGE", name: "Orange Pulpy Soda", category: "Pulpy Soda", price: "50.00", unitName: "glass" },
  { sku: "MCZ-PS-BLUEBERRY", name: "Blueberry Pulpy Soda", category: "Pulpy Soda", price: "50.00", unitName: "glass" },
  { sku: "MCZ-PS-STRAWBERRY", name: "Strawberry Pulpy Soda", category: "Pulpy Soda", price: "50.00", unitName: "glass" },
  { sku: "MCZ-PS-LEMONUP", name: "Lemon Up Pulpy Soda", category: "Pulpy Soda", price: "50.00", unitName: "glass" },
  { sku: "MCZ-PS-GINGERLEMONUP", name: "Ginger Lemon Up Pulpy Soda", category: "Pulpy Soda", price: "50.00", unitName: "glass" },
  { sku: "MCZ-PS-TANGYTWIST", name: "Tangy Twist Pulpy Soda", category: "Pulpy Soda", price: "50.00", unitName: "glass" },

  // 3 Layer Mocktail (₹70), Shots (₹20), Jamun Shot (₹120), Mojito Slush (₹90)
  { sku: "MCZ-3LM-RAINBOW", name: "Rainbow 3 Layer Mocktail", category: "Mocktails & Shots", price: "70.00", unitName: "glass" },
  { sku: "MCZ-3LM-INDIANFLAG", name: "Indian Flag 3 Layer Mocktail", category: "Mocktails & Shots", price: "70.00", unitName: "glass" },
  { sku: "MCZ-3LM-PINEAPPLE", name: "Pineapple 3 Layer Mocktail", category: "Mocktails & Shots", price: "70.00", unitName: "glass" },
  { sku: "MCZ-SH-LEMON", name: "Lemon Shot", category: "Mocktails & Shots", price: "20.00", unitName: "shot" },
  { sku: "MCZ-SH-GINGER", name: "Ginger Shot", category: "Mocktails & Shots", price: "20.00", unitName: "shot" },
  { sku: "MCZ-SH-BLUEBERRY", name: "Blueberry Shot", category: "Mocktails & Shots", price: "20.00", unitName: "shot" },
  { sku: "MCZ-SH-PUDINA", name: "Pudina Shot", category: "Mocktails & Shots", price: "20.00", unitName: "shot" },
  { sku: "MCZ-JS-BOX", name: "Jamun Shot (Box of 4)", category: "Mocktails & Shots", price: "120.00", unitName: "box" },
  { sku: "MCZ-MS-MINT", name: "Mint Mojito Slush", category: "Mocktails & Shots", price: "90.00", unitName: "glass" },
  { sku: "MCZ-MS-POMEGRANATE", name: "Pomegranate Mojito Slush", category: "Mocktails & Shots", price: "90.00", unitName: "glass" },
  { sku: "MCZ-MS-BLUEBERRY", name: "Blueberry Mojito Slush", category: "Mocktails & Shots", price: "90.00", unitName: "glass" },
  { sku: "MCZ-MS-CRANBERRY", name: "Cranberry Mojito Slush", category: "Mocktails & Shots", price: "90.00", unitName: "glass" },
  { sku: "MCZ-MS-GUAVA", name: "Guava Mojito Slush", category: "Mocktails & Shots", price: "90.00", unitName: "glass" },
  { sku: "MCZ-MS-JAMUN", name: "Jamun Mojito Slush", category: "Mocktails & Shots", price: "90.00", unitName: "glass" },

  // ==========================================
  // BOARD 2 OF 3 — SHAKES, COLD COFFEE & SOFTY
  // ==========================================
  // Milk Shake (₹60 & ₹70)
  { sku: "MCZ-MK-ROSE", name: "Rose Milk Shake", category: "Milk Shake", price: "60.00", unitName: "glass" },
  { sku: "MCZ-MK-MANGO", name: "Mango Milk Shake", category: "Milk Shake", price: "60.00", unitName: "glass" },
  { sku: "MCZ-MK-PINEAPPLE", name: "Pineapple Milk Shake", category: "Milk Shake", price: "60.00", unitName: "glass" },
  { sku: "MCZ-MK-KESARPISTA", name: "Kesar Pista Milk Shake", category: "Milk Shake", price: "60.00", unitName: "glass" },
  { sku: "MCZ-MK-BUTTERSCOTCH", name: "Butterscotch Milk Shake", category: "Milk Shake", price: "60.00", unitName: "glass" },
  { sku: "MCZ-MK-KESARRAJBHOG", name: "Kesar Rajbhog Milk Shake", category: "Milk Shake", price: "60.00", unitName: "glass" },
  { sku: "MCZ-MK-CHOCOLATE", name: "Chocolate Milk Shake", category: "Milk Shake", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MK-BLACKCURRANT", name: "Black Currant Milk Shake", category: "Milk Shake", price: "70.00", unitName: "glass" },
  { sku: "MCZ-MK-GULKAND", name: "Gulkand Milk Shake", category: "Milk Shake", price: "70.00", unitName: "glass" },
  // Fruit Milk Shake (₹90)
  { sku: "MCZ-FMK-MANGO", name: "Mango Fruit Milk Shake", category: "Milk Shake", price: "90.00", unitName: "glass" },
  { sku: "MCZ-FMK-SITAFAL", name: "Sitafal Fruit Milk Shake", category: "Milk Shake", price: "90.00", unitName: "glass" },
  { sku: "MCZ-FMK-STRAWBERRY", name: "Strawberry Fruit Milk Shake", category: "Milk Shake", price: "90.00", unitName: "glass" },
  // Nut Milk Shake (₹150)
  { sku: "MCZ-NMK-KAJUANJEER", name: "Kaju Anjeer Nut Milk Shake", category: "Milk Shake", price: "150.00", unitName: "glass" },
  { sku: "MCZ-NMK-KAJUGULKAND", name: "Kaju Gulkand Nut Milk Shake", category: "Milk Shake", price: "150.00", unitName: "glass" },
  { sku: "MCZ-NMK-KAJUBADAM", name: "Kaju Badam Nut Milk Shake", category: "Milk Shake", price: "150.00", unitName: "glass" },

  // MCZ Special Shake
  { sku: "MCZ-SS-CHOCOREO", name: "Chocolate Oreo Special Shake", category: "Special & Thick Shake", price: "130.00", unitName: "glass" },
  { sku: "MCZ-SS-CARAMELOREO", name: "Caramel Oreo Special Shake", category: "Special & Thick Shake", price: "130.00", unitName: "glass" },
  { sku: "MCZ-SS-CHOCOCHIPS", name: "Choco Chips Special Shake", category: "Special & Thick Shake", price: "150.00", unitName: "glass" },
  { sku: "MCZ-SS-KITKAT", name: "KitKat Special Shake", category: "Special & Thick Shake", price: "160.00", unitName: "glass" },
  { sku: "MCZ-SS-BISCOFF", name: "Biscoff Special Shake", category: "Special & Thick Shake", price: "180.00", unitName: "glass" },
  { sku: "MCZ-SS-CHOCOBROWNIE", name: "Choco Brownie Special Shake", category: "Special & Thick Shake", price: "180.00", unitName: "glass" },
  { sku: "MCZ-SS-NUTELLABROWNIE", name: "Nutella Brownie Special Shake", category: "Special & Thick Shake", price: "200.00", unitName: "glass" },

  // Choco Thick Shake
  { sku: "MCZ-CTS-CHOCOLATE", name: "Chocolate Thick Shake", category: "Special & Thick Shake", price: "100.00", unitName: "glass" },
  { sku: "MCZ-CTS-OREO", name: "Oreo Choco Thick Shake", category: "Special & Thick Shake", price: "130.00", unitName: "glass" },
  { sku: "MCZ-CTS-CHOCOCHIPS", name: "Choco Chips Thick Shake", category: "Special & Thick Shake", price: "150.00", unitName: "glass" },
  { sku: "MCZ-CTS-KITKAT", name: "KitKat Choco Thick Shake", category: "Special & Thick Shake", price: "160.00", unitName: "glass" },
  { sku: "MCZ-CTS-BISCOFF", name: "Biscoff Choco Thick Shake", category: "Special & Thick Shake", price: "180.00", unitName: "glass" },
  { sku: "MCZ-CTS-NUTELLA", name: "Nutella Choco Thick Shake", category: "Special & Thick Shake", price: "180.00", unitName: "glass" },
  { sku: "MCZ-CTS-NUTELLABROWNIE", name: "Nutella Brownie Thick Shake", category: "Special & Thick Shake", price: "200.00", unitName: "glass" },
  { sku: "MCZ-CTS-BROWNIEKITKAT", name: "Brownie KitKat Thick Shake", category: "Special & Thick Shake", price: "200.00", unitName: "glass" },

  // Fruit Thick Shake (₹120)
  { sku: "MCZ-FTS-MANGO", name: "Mango Fruit Thick Shake", category: "Special & Thick Shake", price: "120.00", unitName: "glass" },
  { sku: "MCZ-FTS-SITAFAL", name: "Sitafal Fruit Thick Shake", category: "Special & Thick Shake", price: "120.00", unitName: "glass" },
  { sku: "MCZ-FTS-STRAWBERRY", name: "Strawberry Fruit Thick Shake", category: "Special & Thick Shake", price: "120.00", unitName: "glass" },

  // Nut Thick Shake (₹150)
  { sku: "MCZ-NTS-KAJUANJEER", name: "Kaju Anjeer Nut Thick Shake", category: "Special & Thick Shake", price: "150.00", unitName: "glass" },
  { sku: "MCZ-NTS-KAJUGULKAND", name: "Kaju Gulkand Nut Thick Shake", category: "Special & Thick Shake", price: "150.00", unitName: "glass" },
  { sku: "MCZ-NTS-KAJUBADAM", name: "Kaju Badam Nut Thick Shake", category: "Special & Thick Shake", price: "150.00", unitName: "glass" },

  // Cold Coffee
  { sku: "MCZ-CC-CLASSIC", name: "Cold Coffee", category: "Cold Coffee", price: "80.00", unitName: "glass" },
  { sku: "MCZ-CC-CARAMEL", name: "Caramel Coffee", category: "Cold Coffee", price: "90.00", unitName: "glass" },
  { sku: "MCZ-CC-CHOCO", name: "Choco Cold Coffee", category: "Cold Coffee", price: "90.00", unitName: "glass" },
  { sku: "MCZ-CC-ICECREAM", name: "Ice Cream Coffee", category: "Cold Coffee", price: "100.00", unitName: "glass" },

  // ==========================================
  // BOARD 3 OF 3 — WAFFLES, BROWNIES & COMBOS
  // ==========================================
  // Classic Waffle
  { sku: "MCZ-CW-DARK", name: "Classic Dark Waffle", category: "Waffles", price: "50.00", unitName: "pcs" },
  { sku: "MCZ-CW-MILK", name: "Classic Milk Waffle", category: "Waffles", price: "50.00", unitName: "pcs" },
  { sku: "MCZ-CW-WHITE", name: "Classic White Waffle", category: "Waffles", price: "50.00", unitName: "pcs" },
  { sku: "MCZ-CW-DARKMILK", name: "Classic Dark & Milk Waffle", category: "Waffles", price: "70.00", unitName: "pcs" },
  { sku: "MCZ-CW-DARKWHITE", name: "Classic Dark & White Waffle", category: "Waffles", price: "70.00", unitName: "pcs" },

  // Signature Waffle
  { sku: "MCZ-SW-OREO", name: "Oreo Signature Waffle", category: "Waffles", price: "100.00", unitName: "pcs" },
  { sku: "MCZ-SW-KITKAT", name: "KitKat Signature Waffle", category: "Waffles", price: "100.00", unitName: "pcs" },
  { sku: "MCZ-SW-NUTELLA", name: "Nutella Signature Waffle", category: "Waffles", price: "120.00", unitName: "pcs" },
  { sku: "MCZ-SW-BISCOFF", name: "Biscoff Signature Waffle", category: "Waffles", price: "120.00", unitName: "pcs" },
  { sku: "MCZ-SW-COOKIESCREAM", name: "Cookies & Cream Signature Waffle", category: "Waffles", price: "120.00", unitName: "pcs" },
  { sku: "MCZ-SW-TIRAMISU", name: "Tiramisu Signature Waffle", category: "Waffles", price: "120.00", unitName: "pcs" },
  { sku: "MCZ-SW-PISTACHIOKUNAFA", name: "Pistachio Kunafa Signature Waffle", category: "Waffles", price: "140.00", unitName: "pcs" },

  // Hot Brownie
  { sku: "MCZ-HB-DARK", name: "Dark Hot Brownie", category: "Hot Brownie", price: "100.00", unitName: "pcs" },
  { sku: "MCZ-HB-MILK", name: "Milk Hot Brownie", category: "Hot Brownie", price: "100.00", unitName: "pcs" },
  { sku: "MCZ-HB-DARKMILK", name: "Dark & Milk Hot Brownie", category: "Hot Brownie", price: "120.00", unitName: "pcs" },
  { sku: "MCZ-HB-OREOCRUNCHY", name: "Oreo Crunchy Hot Brownie", category: "Hot Brownie", price: "140.00", unitName: "pcs" },
  { sku: "MCZ-HB-KITKATCRUNCHY", name: "KitKat Crunchy Hot Brownie", category: "Hot Brownie", price: "140.00", unitName: "pcs" },
  { sku: "MCZ-HB-COOKIESCREAM", name: "Cookies & Cream Hot Brownie", category: "Hot Brownie", price: "140.00", unitName: "pcs" },
  { sku: "MCZ-HB-TIRAMISU", name: "Tiramisu Hot Brownie", category: "Hot Brownie", price: "140.00", unitName: "pcs" },
  { sku: "MCZ-HB-BISCOFFCRUNCHY", name: "Biscoff Crunchy Hot Brownie", category: "Hot Brownie", price: "160.00", unitName: "pcs" },
  { sku: "MCZ-HB-PISTACHIOKUNAFA", name: "Pistachio Kunafa Hot Brownie", category: "Hot Brownie", price: "180.00", unitName: "pcs" },
  { sku: "MCZ-HB-ADDICECREAM", name: "Add Ice Cream (Brownie Add-on)", category: "Hot Brownie", price: "30.00", unitName: "scoop" },

  // Softy Waffle Cone & Combos
  { sku: "MCZ-SF-VANILLA", name: "Vanilla Softy Waffle Cone", category: "Softy & Combos", price: "50.00", unitName: "cone" },
  { sku: "MCZ-SF-CHOCOLATE", name: "Chocolate Softy Waffle Cone", category: "Softy & Combos", price: "70.00", unitName: "cone" },
  { sku: "MCZ-CB-ADDMOJITO49", name: "Mojito Combo Add-on (With Waffle/Brownie)", category: "Softy & Combos", price: "49.00", unitName: "glass" },
  { sku: "MCZ-CB-CLASSIC-MOJITO", name: "Classic Waffle + Mojito Combo", category: "Softy & Combos", price: "99.00", unitName: "combo" },
  { sku: "MCZ-CB-SIGNATURE-MOJITO", name: "Signature Waffle + Mojito Combo", category: "Softy & Combos", price: "149.00", unitName: "combo" },
  { sku: "MCZ-CB-BROWNIE-MOJITO", name: "Hot Brownie + Mojito Combo", category: "Softy & Combos", price: "149.00", unitName: "combo" },
  { sku: "MCZ-CB-DUO", name: "Duo Combo (2 Mojito + 1 Waffle + 1 Brownie)", category: "Softy & Combos", price: "299.00", unitName: "combo" },
  { sku: "MCZ-CB-FAMILY", name: "Family Pack (4 Mojito + 2 Waffle + 2 Brownie)", category: "Softy & Combos", price: "599.00", unitName: "combo" },
];

async function main() {
  // 1. Ensure core roles exist
  const roleSeeds: Array<{ name: RoleName; description: string }> = [
    { name: RoleName.ADMIN, description: "Full system access" },
    { name: RoleName.MANAGER, description: "Inventory, suppliers, and sales reports" },
    { name: RoleName.CASHIER, description: "POS billing and own sales history" },
  ];

  for (const role of roleSeeds) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
  }

  const adminRole = await prisma.role.findUniqueOrThrow({
    where: { name: RoleName.ADMIN },
  });

  // 2. Seed initial Admin user
  const adminPasswordHash = await bcrypt.hash("Admin@12345", 12);
  await prisma.user.upsert({
    where: { email: "admin@drinkdesk.local" },
    update: {},
    create: {
      name: "Shop Owner",
      email: "admin@drinkdesk.local",
      passwordHash: adminPasswordHash,
      roleId: adminRole.id,
      isActive: true,
    },
  });

  // 3. Seed default shop settings singleton
  await prisma.shopSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      shopName: "My Cold Zone",
      currencySymbol: "₹",
      currencyCode: "INR",
      invoicePrefix: "MCZ",
      defaultTaxRate: "0.00",
      taxInclusive: true,
      receiptFooter: "Thank you for visiting My Cold Zone!",
      printerPaperWidthMm: 80,
    },
  });

  // 4. Upsert MCZ categories
  const categoryIdByName = new Map<string, string>();
  for (const cat of MCZ_CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: { name: cat.name },
      update: { description: cat.description, isActive: true },
      create: { name: cat.name, description: cat.description, isActive: true },
    });
    categoryIdByName.set(cat.name, saved.id);
  }

  // 5. Upsert all MCZ menu items (made-to-order by default: trackStock = false)
  for (const item of MCZ_MENU_ITEMS) {
    const categoryId = categoryIdByName.get(item.category);
    if (!categoryId) {
      throw new Error(`Missing category ${item.category}`);
    }

    await prisma.product.upsert({
      where: { sku: item.sku },
      update: {
        name: item.name,
        categoryId,
        sellingPrice: item.price,
        unitName: item.unitName ?? "serving",
        trackStock: false,
        isActive: true,
      },
      create: {
        sku: item.sku,
        name: item.name,
        categoryId,
        unitName: item.unitName ?? "serving",
        purchaseUnit: "batch",
        unitsPerCase: 1,
        purchasePrice: "0.00",
        sellingPrice: item.price,
        trackStock: false,
        stockQty: 0,
        minStockLevel: 0,
        isActive: true,
      },
    });
  }

  // 6. Clean up empty starter categories that have zero items
  const emptyCategories = await prisma.category.findMany({
    where: {
      name: { notIn: MCZ_CATEGORIES.map((c) => c.name) },
      products: { none: {} },
    },
    select: { id: true },
  });
  if (emptyCategories.length > 0) {
    await prisma.category.deleteMany({
      where: { id: { in: emptyCategories.map((c) => c.id) } },
    });
  }

  // 7. Seed starter raw ingredients & shop supplies for Stock
  const starterIngredients = [
    { name: "Mint Mojito Syrup Bottle", category: "Flavour Bottles", unitName: "bottle", stockQty: "4", minStockLevel: "2" },
    { name: "Orange Flavour Bottle", category: "Flavour Bottles", unitName: "bottle", stockQty: "4", minStockLevel: "2" },
    { name: "Blueberry Crush Bottle", category: "Flavour Bottles", unitName: "bottle", stockQty: "3", minStockLevel: "1" },
    { name: "Kala Khatta Syrup Bottle", category: "Flavour Bottles", unitName: "bottle", stockQty: "3", minStockLevel: "1" },
    { name: "Chocolate Syrup Bottle", category: "Flavour Bottles", unitName: "bottle", stockQty: "5", minStockLevel: "2" },
    { name: "Brownie Bread / Base", category: "Bakery & Base", unitName: "pack", stockQty: "6", minStockLevel: "2" },
    { name: "Waffle Batter Mix", category: "Bakery & Base", unitName: "kg", stockQty: "5", minStockLevel: "2" },
    { name: "Milk", category: "Dairy & Ice Cream", unitName: "liter", stockQty: "12", minStockLevel: "5" },
    { name: "Vanilla Ice Cream Tub", category: "Dairy & Ice Cream", unitName: "tub", stockQty: "3", minStockLevel: "1" },
    { name: "Soda / Carbonated Water", category: "Soda & Beverages", unitName: "bottle", stockQty: "24", minStockLevel: "10" },
    { name: "Disposable Glasses (Pack)", category: "Cups & Packaging", unitName: "pack", stockQty: "10", minStockLevel: "3" },
    { name: "Waffle & Brownie Boxes", category: "Cups & Packaging", unitName: "pcs", stockQty: "50", minStockLevel: "15" },
  ];

  for (const ing of starterIngredients) {
    await prisma.ingredient.upsert({
      where: { name: ing.name },
      update: {},
      create: {
        name: ing.name,
        category: ing.category,
        unitName: ing.unitName,
        stockQty: ing.stockQty,
        minStockLevel: ing.minStockLevel,
        purchasePrice: "0.00",
        isActive: true,
      },
    });
  }

  console.log(
    `Seed completed: ${MCZ_CATEGORIES.length} MCZ categories, ${MCZ_MENU_ITEMS.length} menu items, and ${starterIngredients.length} stock ingredients loaded.`
  );
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
