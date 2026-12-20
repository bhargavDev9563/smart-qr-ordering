import type {
  MenuItem,
  Order,
  Restaurant,
  RestaurantTable,
  StaffCall,
} from "@/types/database";

export const DEMO_RESTAURANT: Restaurant = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Smart Order Restaurant",
  address: "Alkapuri Main Road, Vadodara, Gujarat 390007",
  phone: "+91 265 234 5678",
  gst_percent: 5,
  upi_id: process.env.NEXT_PUBLIC_UPI_ID || "demorestaurant@upi",
  google_review_url:
    process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL ||
    "https://g.page/r/shree-krishna-restaurant-vadodara/review",
};

export function createDemoTables(): RestaurantTable[] {
  return Array.from({ length: 12 }, (_, idx) => {
    const n = idx + 1;
    return {
      id: `table-${n}`,
      restaurant_id: DEMO_RESTAURANT.id,
      table_number: n,
      qr_code: `/table/${n}`,
      status: n === 2 || n === 7 ? "occupied" : n === 4 ? "bill_pending" : "free",
    };
  });
}

export const DEMO_MENU_ITEMS: MenuItem[] = [
  // STARTERS (6)
  {
    id: "m-1",
    name: "Paneer Tikka Angara",
    description:
      "Char-grilled cottage cheese cubes marinated in hung curd, Kashmiri chilli and roasted cumin.",
    price: 280,
    category: "Starter",
    image:
      "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 2,
    is_available: true,
    stock: 22,
  },
  {
    id: "m-2",
    name: "Hara Bhara Kebab",
    description:
      "Crispy spinach, green peas and potato patties stuffed with cashew and mild aromatic spices.",
    price: 220,
    category: "Starter",
    image:
      "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 1,
    is_available: true,
    stock: 18,
  },
  {
    id: "m-3",
    name: "Crispy Veg Manchurian",
    description:
      "Golden vegetable dumplings tossed in tangy Indo-Chinese garlic soy glaze.",
    price: 210,
    category: "Starter",
    image:
      "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 2,
    is_available: true,
    stock: 16,
  },
  {
    id: "m-4",
    name: "Tandoori Gobi Tikka",
    description:
      "Smoky cauliflower florets marinated in yogurt and spices, roasted in a clay oven.",
    price: 340,
    category: "Starter",
    image:
      "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 2,
    is_available: true,
    stock: 14,
  },
  {
    id: "m-5",
    name: "Samosa Chaat Platter",
    description:
      "Crushed punjabi samosas layered with spiced chickpeas, sweet tamarind and chilled curd.",
    price: 160,
    category: "Starter",
    image:
      "https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 2,
    is_available: true,
    stock: 4,
  },
  {
    id: "m-6",
    name: "Malai Paneer Tikka",
    description:
      "Paneer cubes marinated in fresh cream, cardamom and white pepper, then grilled.",
    price: 360,
    category: "Starter",
    image:
      "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 1,
    is_available: true,
    stock: 11,
  },

  // MAIN COURSE (6)
  {
    id: "m-7",
    name: "Paneer Butter Masala",
    description:
      "Soft paneer simmered in velvety tomato-cashew butter gravy finished with kasuri methi.",
    price: 310,
    category: "Main Course",
    image:
      "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 1,
    is_available: true,
    stock: 25,
  },
  {
    id: "m-8",
    name: "Dal Makhani",
    description:
      "Black urad lentils slow-cooked for 18 hours with butter, cream and smoked charcoal aroma.",
    price: 260,
    category: "Main Course",
    image:
      "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 1,
    is_available: true,
    stock: 20,
  },
  {
    id: "m-9",
    name: "Kadhai Paneer",
    description:
      "Cottage cheese, capsicum and onions tossed in freshly pounded coriander and red chilli masala.",
    price: 320,
    category: "Main Course",
    image:
      "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 3,
    is_available: true,
    stock: 18,
  },
  {
    id: "m-10",
    name: "Paneer Makhani",
    description:
      "Paneer simmered in rich spiced makhani tomato gravy with butter and cream.",
    price: 390,
    category: "Main Course",
    image:
      "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 2,
    is_available: true,
    stock: 15,
  },
  {
    id: "m-11",
    name: "Veg Kolhapuri",
    description:
      "Seasonal vegetables cooked in fiery Kolhapuri roasted coconut and sesame gravy.",
    price: 270,
    category: "Main Course",
    image:
      "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 3,
    is_available: true,
    stock: 14,
  },
  {
    id: "m-12",
    name: "Kashmiri Dum Aloo",
    description:
      "Baby potatoes slow-cooked in a Kashmiri-style gravy with fennel and warming spices.",
    price: 420,
    category: "Main Course",
    image:
      "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 3,
    is_available: true,
    stock: 3,
  },

  // BREADS (4)
  {
    id: "m-13",
    name: "Garlic Butter Naan",
    description:
      "Fluffy tandoor-baked refined flour flatbread brushed with roasted garlic and desi ghee.",
    price: 75,
    category: "Breads",
    image:
      "https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 0,
    is_available: true,
    stock: 40,
  },
  {
    id: "m-14",
    name: "Tandoori Butter Roti",
    description:
      "Whole wheat flatbread crisped inside the clay oven and glazed with butter.",
    price: 40,
    category: "Breads",
    image:
      "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 0,
    is_available: true,
    stock: 60,
  },
  {
    id: "m-15",
    name: "Cheese Chilli Kulcha",
    description:
      "Stuffed tandoori kulcha loaded with melted mozzarella, green chillies and fresh cilantro.",
    price: 120,
    category: "Breads",
    image:
      "https://images.unsplash.com/photo-1628294895950-9805252327bc?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 2,
    is_available: true,
    stock: 18,
  },
  {
    id: "m-16",
    name: "Laccha Paratha",
    description:
      "Multi-layered flaky whole wheat flatbread toasted with clarified butter.",
    price: 65,
    category: "Breads",
    image:
      "https://images.unsplash.com/photo-1610057099431-d73a1c9d2f2f?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 0,
    is_available: true,
    stock: 30,
  },

  // RICE (3)
  {
    id: "m-17",
    name: "Hyderabadi Veg Dum Biryani",
    description:
      "Fragrant long-grain basmati rice layered with spiced veggies, saffron milk and fried onions.",
    price: 290,
    category: "Rice",
    image:
      "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 2,
    is_available: true,
    stock: 19,
  },
  {
    id: "m-18",
    name: "Paneer Tikka Biryani",
    description:
      "Slow-sealed basmati biryani layered with paneer tikka, mint, saffron and fried onions.",
    price: 370,
    category: "Rice",
    image:
      "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 2,
    is_available: true,
    stock: 12,
  },
  {
    id: "m-19",
    name: "Jeera Basmati Rice",
    description:
      "Steamed aged basmati rice tempered with golden cumin seeds and ghee.",
    price: 160,
    category: "Rice",
    image:
      "https://images.unsplash.com/photo-1516714435131-44d6b64dc6a2?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 0,
    is_available: true,
    stock: 35,
  },

  // DRINKS (3)
  {
    id: "m-20",
    name: "Kesar Mango Lassi",
    description:
      "Thick chilled yogurt smoothie blended with Ratnagiri Alphonso pulp and saffron strands.",
    price: 130,
    category: "Drinks",
    image:
      "https://images.unsplash.com/photo-1626200419199-391ae4be7a41?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 0,
    is_available: true,
    stock: 24,
  },
  {
    id: "m-21",
    name: "Masala Chaas (Buttermilk)",
    description:
      "Refreshing Vadodara-style spiced buttermilk infused with roasted jeera, mint and rock salt.",
    price: 55,
    category: "Drinks",
    image:
      "https://images.unsplash.com/photo-1544145945-f90425340c7e?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 1,
    is_available: true,
    stock: 45,
  },
  {
    id: "m-22",
    name: "Fresh Lime Soda",
    description:
      "Zesty lemon fizz served sweet, salted or mixed with crushed ice and mint.",
    price: 85,
    category: "Drinks",
    image:
      "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 0,
    is_available: true,
    stock: 30,
  },

  // DESSERTS (3)
  {
    id: "m-23",
    name: "Gulab Jamun with Rabri",
    description:
      "Warm khoya dumplings soaked in rose-cardamom syrup topped with creamy saffron rabri.",
    price: 150,
    category: "Dessert",
    image:
      "https://images.unsplash.com/photo-1666190094762-25f2c2718f09?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 0,
    is_available: true,
    stock: 2,
  },
  {
    id: "m-24",
    name: "Kesar Pista Kulfi",
    description:
      "Traditional slow-reduced malai kulfi studded with Iranian pistachios and saffron.",
    price: 120,
    category: "Dessert",
    image:
      "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 0,
    is_available: true,
    stock: 16,
  },
  {
    id: "m-25",
    name: "Rasmalai Royal",
    description:
      "Feather-light chenna discs bathed in chilled cardamom-saffron sweetened milk.",
    price: 170,
    category: "Dessert",
    image:
      "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=800&auto=format&fit=crop&q=80",
    is_veg: true,
    spicy_level: 0,
    is_available: true,
    stock: 10,
  },
];

export function createDemoOrders(): Order[] {
  const now = Date.now();
  const min = (m: number): string => new Date(now - m * 60000).toISOString();
  const day = (d: number, offsetMins = 0) =>
    new Date(now - d * 86400000 - offsetMins * 60000).toISOString();

  const orders: Order[] = [
    {
      id: "ord-live-7",
      table_id: "table-7",
      table_number: 7,
      status: "new",
      subtotal: 590,
      gst_amount: 29.5,
      total: 619.5,
      payment_method: null,
      payment_status: "pending",
      created_at: min(3),
      order_items: [
        {
          id: "oi-1",
          order_id: "ord-live-7",
          menu_item_id: "m-7",
          item_name: "Paneer Butter Masala",
          unit_price: 310,
          qty: 1,
          note: "Less Spicy, Jain style",
        },
        {
          id: "oi-2",
          order_id: "ord-live-7",
          menu_item_id: "m-13",
          item_name: "Garlic Butter Naan",
          unit_price: 75,
          qty: 2,
          note: "Extra crispy",
        },
        {
          id: "oi-3",
          order_id: "ord-live-7",
          menu_item_id: "m-20",
          item_name: "Kesar Mango Lassi",
          unit_price: 130,
          qty: 1,
          note: "",
        },
      ],
    },
    {
      id: "ord-live-2",
      table_id: "table-2",
      table_number: 2,
      status: "preparing",
      subtotal: 680,
      gst_amount: 34,
      total: 714,
      payment_method: null,
      payment_status: "pending",
      created_at: min(9),
      preparing_at: min(6),
      order_items: [
        {
          id: "oi-4",
          order_id: "ord-live-2",
          menu_item_id: "m-10",
          item_name: "Paneer Makhani",
          unit_price: 390,
          qty: 1,
          note: "Medium spicy",
        },
        {
          id: "oi-5",
          order_id: "ord-live-2",
          menu_item_id: "m-17",
          item_name: "Hyderabadi Veg Dum Biryani",
          unit_price: 290,
          qty: 1,
          note: "",
        },
      ],
    },
    {
      id: "ord-live-4",
      table_id: "table-4",
      table_number: 4,
      status: "served",
      subtotal: 560,
      gst_amount: 28,
      total: 588,
      payment_method: "cash",
      payment_status: "pending",
      created_at: min(25),
      preparing_at: min(22),
      ready_at: min(12),
      served_at: min(10),
      order_items: [
        {
          id: "oi-6",
          order_id: "ord-live-4",
          menu_item_id: "m-1",
          item_name: "Paneer Tikka Angara",
          unit_price: 280,
          qty: 2,
          note: "Extra mint chutney",
        },
      ],
    },
  ];

  // Historical orders across previous 6 days for the 7-day sales chart
  const dailyTotals = [1420, 2180, 1890, 2760, 3150, 2640];
  dailyTotals.forEach((sub, idx) => {
    const d = idx + 1;
    const gst = Math.round(sub * 0.05 * 100) / 100;
    orders.push({
      id: `ord-hist-${d}`,
      table_id: `table-${(d % 12) + 1}`,
      table_number: (d % 12) + 1,
      status: "served",
      subtotal: sub,
      gst_amount: gst,
      total: Math.round((sub + gst) * 100) / 100,
      payment_method: d % 2 === 0 ? "upi" : "card",
      payment_status: "paid",
      created_at: day(d, 0),
      preparing_at: day(d, 2),
      ready_at: day(d, 13 + (d % 4)),
      served_at: day(d, 16),
      paid_at: day(d, 38),
      order_items: [
        {
          id: `oi-h-${d}-1`,
          order_id: `ord-hist-${d}`,
          menu_item_id: "m-7",
          item_name: "Paneer Butter Masala",
          unit_price: 310,
          qty: 2,
          note: "",
        },
        {
          id: `oi-h-${d}-2`,
          order_id: `ord-hist-${d}`,
          menu_item_id: "m-13",
          item_name: "Garlic Butter Naan",
          unit_price: 75,
          qty: 4,
          note: "",
        },
        {
          id: `oi-h-${d}-3`,
          order_id: `ord-hist-${d}`,
          menu_item_id: "m-17",
          item_name: "Hyderabadi Veg Dum Biryani",
          unit_price: 290,
          qty: d % 2 === 0 ? 2 : 1,
          note: "",
        },
      ],
    });
  });

  return orders;
}

export function createDemoStaffCalls(): StaffCall[] {
  return [
    {
      id: "sc-1",
      table_id: "table-7",
      table_number: 7,
      reason: "Need extra plates & water",
      status: "open",
      created_at: new Date(Date.now() - 2 * 60000).toISOString(),
    },
  ];
}
