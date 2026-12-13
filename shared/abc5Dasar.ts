export type AbcCategoryId =
  | "negara"
  | "kota"
  | "hewan"
  | "buah_sayur"
  | "makanan"
  | "benda"
  | "profesi"
  | "olahraga";

export type AbcRuleType = "starts_with" | "ends_with" | "contains" | "two_words";

export interface AbcCategoryMeta {
  id: AbcCategoryId;
  label: string;
  hint: string;
}

export interface AbcWordEntry {
  /** Display name shown in the rally feed and example answers */
  canonical: string;
  /** Alternative spellings / Indonesian-English equivalents */
  aliases?: readonly string[];
}

export interface AbcPrompt {
  id: string;
  categoryId: AbcCategoryId;
  ruleType: AbcRuleType;
  /** Uppercase pattern for starts_with / ends_with / contains, empty for two_words */
  pattern: string;
  /** Short display badge for the prompt tile (e.g. "A", "-IA", "*NG*", "2 KATA") */
  badge: string;
  /** Full readable Indonesian prompt title */
  title: string;
  /** Error message shown when input fails the prompt rule */
  ruleErrorText: string;
  /** Input placeholder */
  placeholder: string;
}

export const ABC_MAX_LIVES = 3;
export const ABC_BASE_TURN_MS = 20_000;
export const ABC_MID_TURN_MS = 15_000;
export const ABC_FAST_TURN_MS = 12_000;

export const ABC_CATEGORIES: Record<AbcCategoryId, AbcCategoryMeta> = {
  negara: {
    id: "negara",
    label: "Negara",
    hint: "Nama negara di dunia (Indonesia / Inggris)",
  },
  kota: {
    id: "kota",
    label: "Kota & Wilayah",
    hint: "Kota atau provinsi di Indonesia & dunia",
  },
  hewan: {
    id: "hewan",
    label: "Hewan",
    hint: "Nama binatang darat, laut, maupun udara",
  },
  buah_sayur: {
    id: "buah_sayur",
    label: "Buah & Sayur",
    hint: "Nama buah-buahan atau sayuran",
  },
  makanan: {
    id: "makanan",
    label: "Makanan & Minuman",
    hint: "Hidangan, jajanan, atau minuman populer",
  },
  benda: {
    id: "benda",
    label: "Benda",
    hint: "Barang atau alat di sekitar kita",
  },
  profesi: {
    id: "profesi",
    label: "Profesi",
    hint: "Pekerjaan atau bidang keahlian",
  },
  olahraga: {
    id: "olahraga",
    label: "Olahraga",
    hint: "Cabang olahraga atau aktivitas fisik",
  },
};

type RawWordItem = string | AbcWordEntry;

function toEntries(items: readonly RawWordItem[]): AbcWordEntry[] {
  return items.map((item) =>
    typeof item === "string" ? { canonical: item } : item
  );
}

export const ABC_DICTIONARY: Record<AbcCategoryId, readonly AbcWordEntry[]> = {
  negara: toEntries([
    // A
    { canonical: "Amerika Serikat", aliases: ["Amerika", "AS", "USA", "United States"] },
    "Argentina",
    "Australia",
    "Austria",
    { canonical: "Afganistan", aliases: ["Afghanistan"] },
    "Albania",
    { canonical: "Aljazair", aliases: ["Algeria"] },
    "Andorra",
    "Angola",
    "Armenia",
    "Azerbaijan",
    { canonical: "Afrika Selatan", aliases: ["Afsel"] },
    { canonical: "Arab Saudi", aliases: ["Arab"] },
    "Antigua dan Barbuda",
    // B
    { canonical: "Belanda", aliases: ["Netherlands", "Holland"] },
    { canonical: "Belgia", aliases: ["Belgium"] },
    { canonical: "Brasil", aliases: ["Brazil"] },
    { canonical: "Brunei", aliases: ["Brunei Darussalam"] },
    "Bangladesh",
    "Bahrain",
    "Bahama",
    "Barbados",
    "Belarus",
    "Belize",
    "Benin",
    "Bhutan",
    "Bolivia",
    "Bosnia",
    "Botswana",
    "Bulgaria",
    "Burkina Faso",
    "Burundi",
    // C-H
    { canonical: "Ceko", aliases: ["Czech", "Czechia", "Republik Ceko"] },
    { canonical: "Chili", aliases: ["Chile"] },
    { canonical: "China", aliases: ["Cina", "Tiongkok", "RRC"] },
    { canonical: "Denmark", aliases: [] },
    "Dominika",
    "Ekuador",
    { canonical: "Estonia", aliases: [] },
    { canonical: "Etiopia", aliases: ["Ethiopia"] },
    "Fiji",
    { canonical: "Filipina", aliases: ["Philippines"] },
    { canonical: "Finlandia", aliases: ["Finland"] },
    "Gabon",
    "Gambia",
    { canonical: "Georgia", aliases: [] },
    "Ghana",
    "Grenada",
    "Guatemala",
    "Guinea",
    "Guyana",
    "Haiti",
    "Honduras",
    { canonical: "Hungaria", aliases: ["Hongaria", "Hungary"] },
    // J-N
    "Jamaika",
    { canonical: "Jerman", aliases: ["Germany"] },
    { canonical: "Jepang", aliases: ["Japan"] },
    "Laos",
    "Latvia",
    { canonical: "Lebanon", aliases: ["Libanon"] },
    "Lesotho",
    "Liberia",
    "Libya",
    "Liechtenstein",
    "Lituania",
    { canonical: "Luksemburg", aliases: ["Luxembourg"] },
    "Makedonia Utara",
    "Malawi",
    "Namibia",
    "Nauru",
    "Nepal",
    "Niger",
    "Nigeria",
    "Nikaragua",
    { canonical: "Norwegia", aliases: ["Norway"] },
    // O-R
    "Oman",
    "Qatar",
    { canonical: "Rumania", aliases: ["Romania"] },
    { canonical: "Rusia", aliases: ["Russia"] },
    "Rwanda",
    // T-Z
    "Tanzania",
    "Tajikistan",
    "Taiwan",
    "Thailand",
    "Timor Leste",
    "Togo",
    "Tonga",
    "Trinidad dan Tobago",
    "Tunisia",
    "Turkmenistan",
    { canonical: "Turki", aliases: ["Turkey", "Turkiye"] },
    "Tuvalu",
    "Uganda",
    { canonical: "Ukraina", aliases: ["Ukraine"] },
    { canonical: "Uni Emirat Arab", aliases: ["UEA", "UAE"] },
    "Uruguay",
    "Uzbekistan",
    "Vanuatu",
    { canonical: "Vatikan", aliases: ["Vatican"] },
    "Venezuela",
    "Vietnam",
    "Yaman",
    { canonical: "Yordania", aliases: ["Jordan"] },
    { canonical: "Yunani", aliases: ["Greece"] },
    "Zambia",
    "Zimbabwe",
    // I
    "Indonesia",
    "India",
    { canonical: "Inggris", aliases: ["UK", "Britania Raya", "England"] },
    { canonical: "Italia", aliases: ["Italy"] },
    { canonical: "Irlandia", aliases: ["Ireland"] },
    { canonical: "Islandia", aliases: ["Iceland"] },
    "Iran",
    "Irak",
    "Israel",
    // K
    { canonical: "Kanada", aliases: ["Canada"] },
    { canonical: "Korea Selatan", aliases: ["Korea", "Korsel"] },
    { canonical: "Korea Utara", aliases: ["Korut"] },
    { canonical: "Kamboja", aliases: ["Cambodia"] },
    { canonical: "Kroasia", aliases: ["Croatia"] },
    { canonical: "Kolombia", aliases: ["Colombia"] },
    { canonical: "Kuba", aliases: ["Cuba"] },
    "Kazakhstan",
    "Kenya",
    "Kuwait",
    "Kamerun",
    "Kongo",
    "Kosta Rika",
    "Kirgizstan",
    // M
    "Malaysia",
    { canonical: "Meksiko", aliases: ["Mexico"] },
    { canonical: "Mesir", aliases: ["Egypt"] },
    { canonical: "Maroko", aliases: ["Morocco"] },
    "Myanmar",
    "Mongolia",
    "Monako",
    "Maladewa",
    "Malta",
    "Madagaskar",
    "Mali",
    "Mauritius",
    "Moldova",
    "Montenegro",
    "Mozambik",
    // P
    { canonical: "Prancis", aliases: ["Perancis", "France"] },
    "Portugal",
    { canonical: "Polandia", aliases: ["Poland"] },
    "Pakistan",
    "Palestina",
    "Panama",
    "Papua Nugini",
    "Paraguay",
    "Peru",
    "Puerto Riko",
    // S
    { canonical: "Singapura", aliases: ["Singapore"] },
    { canonical: "Spanyol", aliases: ["Spain"] },
    { canonical: "Swedia", aliases: ["Sweden"] },
    { canonical: "Swiss", aliases: ["Switzerland"] },
    { canonical: "Selandia Baru", aliases: ["New Zealand"] },
    { canonical: "Skotlandia", aliases: ["Scotland"] },
    "Serbia",
    "Senegal",
    "Sierra Leone",
    "Siprus",
    "Slovakia",
    "Slovenia",
    "Somalia",
    "Sri Lanka",
    "Sudan",
    "Suriname",
    { canonical: "Suriah", aliases: ["Syria"] },
  ]),

  kota: toEntries([
    // A
    "Aceh",
    "Ambon",
    "Amsterdam",
    "Ankara",
    { canonical: "Athena", aliases: ["Athens"] },
    "Atlanta",
    "Auckland",
    "Austin",
    // B
    "Bandung",
    "Bekasi",
    "Bogor",
    "Bali",
    "Banten",
    "Balikpapan",
    "Banjarmasin",
    "Batam",
    "Bengkulu",
    "Banda Aceh",
    "Bandar Lampung",
    "Banyuwangi",
    "Blitar",
    "Bukittinggi",
    "Binjai",
    "Bima",
    "Batu",
    "Bangkok",
    "Beijing",
    "Berlin",
    "Barcelona",
    "Boston",
    "Brussels",
    "Budapest",
    "Busan",
    // C-D
    "Cianjur",
    "Cilacap",
    "Cilegon",
    "Cimahi",
    "Cirebon",
    "Chicago",
    "Denpasar",
    "Depok",
    "Dili",
    "Doha",
    "Dubai",
    "Dublin",
    // G-H
    "Garut",
    "Gorontalo",
    "Gresik",
    "Gunungsitoli",
    "Hanoi",
    "Havana",
    "Helsinki",
    "Hong Kong",
    "Houston",
    // J
    "Jakarta",
    "Jambi",
    "Jayapura",
    "Jember",
    "Jepara",
    "Jombang",
    { canonical: "Jogja", aliases: ["Yogyakarta", "Jogjakarta"] },
    "Jawa Barat",
    "Jawa Tengah",
    "Jawa Timur",
    "Jeddah",
    "Johannesburg",
    // K
    "Kediri",
    "Kendari",
    "Kupang",
    "Karawang",
    "Klaten",
    "Kudus",
    "Kebumen",
    "Karanganyar",
    "Kalimantan",
    "Kuala Lumpur",
    "Kyoto",
    "Kairo",
    "Karachi",
    "Kobe",
    // L
    "Lamongan",
    "Lampung",
    "Langsa",
    "Lhokseumawe",
    "Lombok",
    "London",
    "Los Angeles",
    "Lubuklinggau",
    "Lumajang",
    "Lisbon",
    "Lyon",
    // M
    "Medan",
    "Makassar",
    "Malang",
    "Manado",
    "Mataram",
    "Magelang",
    "Madiun",
    "Mojokerto",
    "Metro",
    "Merauke",
    "Maluku",
    "Madrid",
    "Manchester",
    "Manila",
    "Melbourne",
    "Miami",
    "Milan",
    "Moskow",
    "Mumbai",
    "Munich",
    // P
    "Palembang",
    "Padang",
    "Pekanbaru",
    "Pontianak",
    "Palu",
    "Pangkalpinang",
    "Pasuruan",
    "Pekalongan",
    "Purwokerto",
    "Probolinggo",
    "Papua",
    "Paris",
    "Perth",
    "Phuket",
    "Praha",
    // S
    "Surabaya",
    "Semarang",
    { canonical: "Solo", aliases: ["Surakarta"] },
    "Samarinda",
    "Serang",
    "Sukabumi",
    "Salatiga",
    "Sidoarjo",
    "Sleman",
    "Singkawang",
    "Sorong",
    "Subang",
    "Sumedang",
    "Sulawesi",
    "Sumatera",
    "Seoul",
    "Shanghai",
    "Sydney",
    "San Francisco",
    "Seattle",
    "Stockholm",
    // T
    "Tangerang",
    "Tasikmalaya",
    "Tegal",
    "Ternate",
    "Tarakan",
    "Tanjungpinang",
    "Tebing Tinggi",
    "Tuban",
    "Tulungagung",
    "Tokyo",
    "Toronto",
    "Taipei",
    "Teheran",
    "Turin",
    // N-R
    "Nganjuk",
    "Ngawi",
    "Nias",
    "Nusa Tenggara",
    "Nagoya",
    "Nairobi",
    "New York",
    "Osaka",
    "Oslo",
    "Riau",
    "Rembang",
    "Rio de Janeiro",
    { canonical: "Roma", aliases: ["Rome"] },
    "Rotterdam",
    // U-Z
    "Ubud",
    "Ungaran",
    "Vienna",
    "Venice",
    "Wamena",
    "Wonogiri",
    "Wonosobo",
    "Washington",
    "Warsawa",
    "Wellington",
    "Zurich",
  ]),

  hewan: toEntries([
    // A
    "Ayam",
    "Anjing",
    "Angsa",
    "Antelop",
    "Alpaka",
    "Anakonda",
    "Armadillo",
    "Arwana",
    "Anoa",
    "Albatros",
    "Anemon",
    // B
    "Buaya",
    "Beruang",
    "Burung",
    "Babi",
    "Banteng",
    "Badak",
    "Bebek",
    "Belalang",
    "Belut",
    "Bunglon",
    "Bintang Laut",
    "Bison",
    "Babon",
    "Bekantan",
    "Beo",
    "Biawak",
    "Buldog",
    // C-F
    "Cacing",
    "Capung",
    "Cendrawasih",
    "Cheetah",
    "Cicak",
    "Cumi-cumi",
    "Domba",
    "Dodo",
    "Dugong",
    "Duyung",
    "Elang",
    "Echidna",
    "Flamingo",
    "Ferret",
    "Rubah",
    "Rusa",
    "Rajawali",
    "Rakun",
    "Rangkong",
    "Rayap",
    "Zebra",
    // G
    "Gajah",
    "Gorila",
    "Gurita",
    "Gagak",
    "Gazelle",
    "Gecko",
    "Gereja",
    "Gabus",
    "Gurame",
    "Gelatik",
    // H
    "Harimau",
    "Hiu",
    "Hamster",
    "Hyena",
    "Hiena",
    "Hering",
    "Husky",
    // I-J
    "Iguana",
    "Ikan Mas",
    "Ikan Lele",
    "Ikan Pari",
    "Impala",
    "Jaguar",
    "Jalak",
    "Jangkrik",
    "Jerapah",
    // K
    "Kucing",
    "Kelinci",
    "Komodo",
    "Kanguru",
    "Kuda",
    "Kambing",
    "Kerbau",
    { canonical: "Kura-kura", aliases: ["Kura Kura", "Kurakura"] },
    "Kodok",
    "Katak",
    "Kepiting",
    "Kelelawar",
    "Koala",
    "Kadal",
    "Kalajengking",
    "Kecoa",
    "Kumbang",
    { canonical: "Kupu-kupu", aliases: ["Kupu Kupu", "Kupukupu"] },
    "Kijang",
    "Kutilang",
    "Kakaktua",
    "Kuda Nil",
    "Kuda Laut",
    "Kasuari",
    "Kera",
    "Keong",
    "Kerang",
    "Koi",
    // L
    "Lumba-lumba",
    "Lele",
    "Lebah",
    "Lalat",
    "Laba-laba",
    "Landak",
    "Luwak",
    "Lobster",
    "Lintah",
    "Llama",
    "Lemur",
    "Leopard",
    "Lutung",
    // M
    "Monyet",
    "Macan",
    "Merpati",
    "Merak",
    "Marmut",
    "Musang",
    "Marmot",
    "Mujair",
    "Megalodon",
    "Manta",
    "Meerkat",
    "Maleo",
    // P
    "Paus",
    "Panda",
    "Penguin",
    "Pinguin",
    "Pari",
    "Penyu",
    "Puma",
    "Panter",
    "Piranha",
    "Pelikan",
    "Parkit",
    "Puyuh",
    "Patin",
    "Platipus",
    "Piton",
    // S
    "Sapi",
    "Singa",
    "Serigala",
    "Semut",
    "Siput",
    "Sotong",
    "Simpanse",
    "Sigung",
    "Salmon",
    "Sarden",
    "Salamander",
    "Sloth",
    "Stingray",
    // T
    "Tikus",
    "Tupai",
    "Tokek",
    "Tawon",
    "Tuna",
    "Tenggiri",
    "Tongkol",
    "Teri",
    "Trenggiling",
    "Tapir",
    "Tarantula",
    "Tarsius",
    "Tiram",
    "Teripang",
    "Trilobita",
    // U
    "Ular",
    "Udang",
    "Unta",
    "Ulat",
    { canonical: "Ubur-ubur", aliases: ["Ubur Ubur", "Uburubur"] },
    "Undur-undur",
    "Orangutan",
    // N-W
    "Nuri",
    "Nyamuk",
    "Narwhal",
    "Walabi",
    "Walet",
    "Wombat",
  ]),

  buah_sayur: toEntries([
    // A
    "Apel",
    "Anggur",
    "Alpukat",
    "Aprikot",
    "Asam",
    "Arbei",
    "Asparagus",
    "Artichoke",
    "Arugula",
    "Ara",
    // B
    "Bayam",
    "Brokoli",
    "Bawang Merah",
    "Bawang Putih",
    "Bawang",
    "Buncis",
    "Belimbing",
    "Bengkuang",
    "Bit",
    "Blewah",
    { canonical: "Blueberry", aliases: ["Bluberi"] },
    "Blackberry",
    "Buah Naga",
    "Bawang Bombay",
    // C-I
    { canonical: "Cabai", aliases: ["Cabe", "Chili"] },
    "Caisim",
    "Cempedak",
    { canonical: "Ceri", aliases: ["Cherry"] },
    "Daun Bawang",
    "Daun Salam",
    "Delima",
    "Duku",
    "Durian",
    "Edamame",
    "Ercis",
    "Gandaria",
    "Gambas",
    "Gandum",
    "Horenzo",
    // J
    "Jeruk",
    "Jambu",
    "Jambu Biji",
    "Jambu Air",
    "Jagung",
    "Jahe",
    "Jengkol",
    "Jamur",
    "Jeruk Nipis",
    "Jeruk Bali",
    "Jambu Monyet",
    // K
    "Kangkung",
    "Kentang",
    "Kubis",
    "Kol",
    "Kacang Panjang",
    "Kacang",
    "Kelapa",
    "Kurma",
    "Kiwi",
    "Kedondong",
    "Kelengkeng",
    "Kesemek",
    "Kemangi",
    "Kunyit",
    "Kucai",
    "Kembang Kol",
    "Kapri",
    "Kacang Tanah",
    "Kacang Hijau",
    // L
    "Labu",
    "Leci",
    "Lemon",
    "Lengkuas",
    "Lobak",
    "Lengkeng",
    "Lime",
    "Lontar",
    "Leunca",
    "Labu Siam",
    // M
    "Mangga",
    "Melon",
    "Manggis",
    "Markisa",
    "Mentimun",
    "Mengkudu",
    "Matoa",
    "Melinjo",
    "Mint",
    "Mulberry",
    "Mandarin",
    // P
    "Pisang",
    "Pepaya",
    "Pir",
    "Persik",
    "Plum",
    "Pare",
    "Petai",
    "Paprika",
    "Pakcoy",
    "Pokcoy",
    "Peterseli",
    "Pala",
    "Pinang",
    // S
    "Semangka",
    "Salak",
    "Sirsak",
    "Sawo",
    "Srikaya",
    "Stroberi",
    "Strawberry",
    "Sawi",
    "Selada",
    "Seledri",
    "Singkong",
    "Sukun",
    "Serai",
    "Sereh",
    // T
    "Tomat",
    "Terong",
    "Timun",
    "Tauge",
    "Toge",
    "Tebu",
    "Talas",
    "Terung",
    "Tangerine",
    "Tamarind",
    // N-Z
    "Nanas",
    "Nangka",
    "Nektarin",
    "Okra",
    "Oyong",
    "Rambutan",
    "Raspberry",
    "Rebung",
    "Rosela",
    "Ubi",
    "Ubi Jalar",
    "Ubi Ungu",
    "Waluh",
    "Wortel",
    "Zaitun",
    "Zucchini",
  ]),

  makanan: toEntries([
    // A
    "Agar-agar",
    "Apem",
    "Arem-arem",
    "Asinan",
    "Ayam Bakar",
    "Ayam Goreng",
    "Ayam Penyet",
    "Ayam Taliwang",
    // B
    "Bakso",
    "Batagor",
    "Bubur",
    "Bubur Ayam",
    "Bakmi",
    "Bakwan",
    "Bakpia",
    "Bika Ambon",
    "Bolu",
    "Brownies",
    "Burger",
    "Burrito",
    "Boba",
    "Bandrek",
    "Bajigur",
    "Bebek Goreng",
    "Bihun",
    "Biskuit",
    "Botok",
    "Brongkos",
    "Babi Guling",
    "Brem",
    // C-F
    "Cakwe",
    "Capcay",
    "Cendol",
    "Cheesecake",
    "Cilok",
    "Cimol",
    "Cireng",
    "Coto Makassar",
    "Croissant",
    "Dawet",
    "Dendeng",
    "Dimsum",
    "Dodol",
    { canonical: "Donat", aliases: ["Donut"] },
    "Empal",
    "Es Buah",
    "Es Campur",
    "Es Doger",
    { canonical: "Es Krim", aliases: ["Ice Cream"] },
    "Es Teh",
    "Es Teler",
    "Espresso",
    "French Fries",
    "Fried Chicken",
    "Fuyunghai",
    // G
    { canonical: "Gado-gado", aliases: ["Gado Gado", "Gadogado"] },
    "Gudeg",
    "Gulai",
    "Gorengan",
    "Geprek",
    "Gyoza",
    "Gelato",
    "Gethuk",
    "Getuk",
    "Gimbap",
    "Gnocchi",
    "Gule",
    "Garang Asem",
    // I-L
    "Iga Bakar",
    "Ikan Bakar",
    "Jajanan Pasar",
    "Jamu",
    "Jasuke",
    "Jenang",
    "Jus",
    "Laksa",
    "Lalapan",
    "Lapis Legit",
    "Lasagna",
    "Lemper",
    "Lontong",
    "Lontong Sayur",
    "Lumpia",
    "Lupis",
    // K
    "Ketoprak",
    "Kerak Telor",
    "Kwetiau",
    "Kari",
    "Kebab",
    "Kue",
    "Kue Cubit",
    "Kue Lapis",
    "Kue Putu",
    "Kue Lumpur",
    "Klepon",
    "Kopi",
    "Kerupuk",
    "Kripik",
    "Keripik",
    "Kroket",
    "Katsu",
    "Kimchi",
    "Kolak",
    "Karedok",
    "Kue Pancong",
    "Kue Pukis",
    "Kue Sus",
    // M
    "Martabak",
    "Mie Ayam",
    "Mie Goreng",
    "Mie",
    "Mi",
    "Mochi",
    "Makaroni",
    "Mendoan",
    "Matcha",
    "Milkshake",
    "Mangut",
    "Miso",
    "Muffin",
    "Macaron",
    // N
    "Nasi Goreng",
    "Nasi Uduk",
    "Nasi Padang",
    "Nasi Kuning",
    "Nasi Liwet",
    "Nasi Campur",
    "Nasi Bakar",
    "Nastar",
    "Nugget",
    "Nachos",
    "Nagasari",
    "Nasi Pecel",
    // P
    "Pempek",
    "Pecel",
    "Pecel Lele",
    "Pizza",
    "Pasta",
    "Pancake",
    "Puding",
    "Pastel",
    "Perkedel",
    "Pisang Goreng",
    "Pukis",
    "Putu",
    "Peyek",
    "Pangsit",
    "Popcorn",
    "Pindang",
    "Pancong",
    "Pie",
    // R
    "Rendang",
    "Rawon",
    "Ramen",
    "Roti",
    "Roti Bakar",
    "Risol",
    "Risoles",
    "Rujak",
    "Rempeyek",
    "Ravioli",
    "Rica-rica",
    "Roti Canai",
    "Rangin",
    // S
    "Sate",
    "Soto",
    "Siomay",
    "Seblak",
    "Sop",
    "Sup",
    "Sushi",
    "Steak",
    "Spaghetti",
    "Sandwich",
    "Salad",
    "Serabi",
    "Sosis",
    "Susu",
    "Soda",
    "Semur",
    "Sayur Asem",
    "Sayur Lodeh",
    "Sashimi",
    "Soto Betawi",
    "Sate Padang",
    "Sate Taichan",
    // T
    "Tahu",
    "Tempe",
    "Tongseng",
    "Teh",
    "Teh Tarik",
    "Taco",
    "Takoyaki",
    "Tempura",
    "Tiramisu",
    "Toast",
    "Telur Dadar",
    "Telur Balado",
    "Taoge Goreng",
    "Tape",
    "Tahu Bulat",
    "Tahu Gejrot",
    "Tahu Sumedang",
    "Tumpeng",
    // O-W
    "Oatmeal",
    "Omelet",
    "Onde-onde",
    "Opor",
    "Opor Ayam",
    "Otak-otak",
    "Udon",
    "Urap",
    { canonical: "Wafel", aliases: ["Waffle"] },
    "Wedang Jahe",
    "Wedang Ronde",
    "Wingko",
  ]),

  benda: toEntries([
    // A
    "AC",
    "Akuarium",
    "Album",
    "Amplifier",
    "Amplop",
    "Angklung",
    "Antena",
    "Anting",
    "Apron",
    "Asbak",
    "Atap",
    // B
    "Buku",
    "Bola",
    "Bantal",
    "Baju",
    "Botol",
    "Baterai",
    "Baskom",
    "Baut",
    "Benang",
    "Besi",
    "Batu",
    "Bambu",
    "Baling-baling",
    "Baki",
    "Bakiak",
    "Bedak",
    "Bel",
    "Bendera",
    "Bensin",
    "Bola Lampu",
    "Borang",
    "Bros",
    "Busi",
    "Busur",
    // C-E
    "Cangkir",
    "Cangkul",
    "Cat",
    "Catur",
    "Celana",
    "Cermin",
    "Cetakan",
    "Cincin",
    "Cobek",
    "Colokan",
    "Dadu",
    "Dasi",
    "Daster",
    "Dompet",
    "Dongkrak",
    "Drum",
    "Dupa",
    "Earphone",
    "Ember",
    "Engsel",
    // G
    "Gelas",
    "Garpu",
    "Gunting",
    "Gitar",
    "Gembok",
    "Guling",
    "Gayung",
    "Gergaji",
    "Gantungan",
    "Gorden",
    "Gendang",
    "Gasing",
    "Gawang",
    "Garam",
    "Gula",
    "Gawai",
    "Gerobak",
    "Genta",
    // H-J
    "Handuk",
    "Hanger",
    { canonical: "Handphone", aliases: ["HP", "Smartphone"] },
    "Headset",
    "Helm",
    "Jaket",
    "Jam",
    "Jam Dinding",
    "Jam Tangan",
    "Jaring",
    "Jarum",
    "Jas",
    "Jas Hujan",
    "Jendela",
    "Jilbab",
    // K
    "Kursi",
    "Kasur",
    "Kipas",
    "Kipas Angin",
    "Kunci",
    "Kaca",
    "Kacamata",
    "Kalender",
    "Kamera",
    "Kalkulator",
    "Koper",
    "Kompor",
    "Kertas",
    "Kardus",
    "Kantong",
    "Karpet",
    "Kabel",
    "Kapak",
    "Kuali",
    "Kancing",
    "Krayon",
    "Kuas",
    "Korek",
    "Ketel",
    "Keyboard",
    "Komputer",
    "Kulkas",
    "Kemoceng",
    "Keranjang",
    "Keset",
    // L
    "Lampu",
    "Lemari",
    "Laptop",
    "Lilin",
    "Lem",
    "Layar",
    "Lonceng",
    "Laci",
    "Loyang",
    "Lensa",
    "Lentera",
    "Linggis",
    "Lukisan",
    "Lipstik",
    // M
    "Meja",
    "Mangkok",
    "Mangkuk",
    "Motor",
    "Mobil",
    "Mikrofon",
    "Mic",
    "Mesin Cuci",
    "Mouse",
    "Monitor",
    "Masker",
    "Matras",
    "Map",
    "Meteran",
    "Minyak",
    "Magnet",
    "Mesin",
    "Mainan",
    "Mahkota",
    // P
    "Piring",
    "Pena",
    "Pulpen",
    "Pensil",
    "Penghapus",
    "Penggaris",
    "Pintu",
    "Panci",
    "Pisau",
    "Palu",
    "Paku",
    "Payung",
    "Papan",
    "Papan Tulis",
    "Ponsel",
    "Powerbank",
    "Printer",
    "Proyektor",
    "Parfum",
    "Pel",
    "Pita",
    "Plastik",
    "Pompa",
    "Peti",
    "Piano",
    // S
    "Sendok",
    "Sapu",
    "Sepatu",
    "Sandal",
    "Sendal",
    "Selimut",
    "Seprei",
    "Sofa",
    "Setrika",
    "Senter",
    "Sisir",
    "Sikat",
    "Sikat Gigi",
    "Sabun",
    "Sampo",
    "Spidol",
    "Stapler",
    "Stiker",
    "Speaker",
    "Sepeda",
    "Sumpit",
    "Saringan",
    "Sekop",
    "Senar",
    "Serbet",
    "Seruling",
    // T
    "Tas",
    "Topi",
    "Tali",
    "Tisu",
    "Tissue",
    "Televisi",
    "TV",
    "Telepon",
    "Tablet",
    "Tang",
    "Tangga",
    "Talenan",
    "Teko",
    "Termos",
    "Tempat Sampah",
    "Tempat Tidur",
    "Tikar",
    "Tirai",
    "Tinta",
    "Toples",
    "Trompet",
    "Tongkat",
    "Truk",
    "Tutup",
    // N-W
    "Nampan",
    "Notebook",
    "Obat",
    "Obeng",
    "Obor",
    "Oven",
    "Radio",
    "Rak",
    "Raket",
    "Rantai",
    "Remote",
    "Roda",
    "Rok",
    "Rompi",
    "Router",
    "Rubik",
    "Uang",
    "Ubin",
    "Ulekan",
    "USB",
    "Wadah",
    "Wajan",
    "Wastafel",
    "Webcam",
    "Wig",
  ]),

  profesi: toEntries([
    // A
    "Arsitek",
    "Aktor",
    "Aktris",
    "Akuntan",
    "Apoteker",
    "Astronot",
    "Atlet",
    "Auditor",
    "Analis",
    "Animator",
    "Antropolog",
    "Arkeolog",
    "Advokat",
    // B-C
    "Barista",
    "Bartender",
    "Bendahara",
    "Bidan",
    "Blogger",
    "Broker",
    "Bupati",
    "Buruh",
    "Camat",
    "Chef",
    "Content Creator",
    "Copywriter",
    "Ilmuwan",
    "Nelayan",
    "Wartawan",
    "Relawan",
    "Negarawan",
    // D
    "Dokter",
    "Dosen",
    "Desainer",
    "Detektif",
    "Diplomat",
    "Direktur",
    "Dokter Gigi",
    "Dokter Hewan",
    "Dalang",
    "Damkar",
    "DJ",
    "Driver",
    // E-J
    "Editor",
    "Ekonom",
    "Engineer",
    "Entrepreneur",
    "Farmasis",
    "Fisikawan",
    "Fotografer",
    "Freelancer",
    "Geolog",
    "Gubernur",
    "Guide",
    "Guru",
    "Hakim",
    "Host",
    "Humas",
    "Illustrator",
    "Influencer",
    "Inspektur",
    "Instruktur",
    "Insinyur",
    "Jaksa",
    "Jurnalis",
    "Juru Masak",
    "Juru Parkir",
    // K
    "Koki",
    "Kasir",
    "Kurir",
    "Karyawan",
    "Konsultan",
    "Kontraktor",
    "Komedian",
    "Komposer",
    "Koreografer",
    "Kameramen",
    "Kapten",
    "Kondektur",
    "Kuli",
    "Kritikus",
    // M
    "Masinis",
    "Montir",
    "Mekanik",
    "Manajer",
    "Musisi",
    "Model",
    "Menteri",
    "Mandor",
    "Marketing",
    "Moderator",
    "MC",
    "Magician",
    // P
    "Polisi",
    "Pilot",
    "Petani",
    "Pedagang",
    "Pengacara",
    "Penulis",
    "Pelukis",
    "Penyanyi",
    "Perawat",
    "Pemadam Kebakaran",
    "Programmer",
    "Penjahit",
    "Penari",
    "Pelaut",
    "Pesulap",
    "Psikolog",
    "Pustakawan",
    "Pendeta",
    "Peternak",
    "Peneliti",
    "Presenter",
    "Produser",
    "Pramugari",
    "Pramugara",
    "Penerjemah",
    "Pengusaha",
    "Pegawai",
    "Pemandu Wisata",
    // S
    "Satpam",
    "Sopir",
    "Supir",
    "Sekretaris",
    "Seniman",
    "Sutradara",
    "Suster",
    "Sales",
    "Sastrawan",
    "Sejarawan",
    "Sosiolog",
    "Stuntman",
    "Stylist",
    "Surveyor",
    // N-W
    "Nakhoda",
    "Notaris",
    "Novelis",
    "Operator",
    "Orator",
    "Rektor",
    "Reporter",
    "Resepsionis",
    "Reviewer",
    "Tabib",
    "Teknisi",
    "Teller",
    "Tentara",
    "Terapis",
    "Translator",
    "Tukang",
    "Tukang Cukur",
    "Tukang Kayu",
    "Tukang Kebun",
    "Tukang Las",
    "Tukang Ledeng",
    "Tukang Pos",
    "Tutor",
    { canonical: "Ustaz", aliases: ["Ustadz", "Ulama"] },
    "Wali Kota",
    "Wasit",
    "Web Developer",
    "Welder",
    "Wiraswasta",
    "Wirausaha",
    "Writer",
  ]),

  olahraga: toEntries([
    // A
    "Aerobik",
    "Aikido",
    "Anggar",
    "Angkat Besi",
    "Arung Jeram",
    "Atletik",
    // B
    { canonical: "Basket", aliases: ["Bola Basket", "Basketball"] },
    { canonical: "Bulutangkis", aliases: ["Bulu Tangkis", "Badminton"] },
    "Berenang",
    "Bersepeda",
    "Berkuda",
    { canonical: "Boling", aliases: ["Bowling"] },
    { canonical: "Biliar", aliases: ["Billiard", "Bilyar"] },
    { canonical: "Bisbol", aliases: ["Baseball"] },
    "Bela Diri",
    "Balap Motor",
    "Balap Mobil",
    "Balap Sepeda",
    "Binaraga",
    "Bola Voli",
    "Bola Tangan",
    "Boxing",
    // C-J
    "Catur",
    "Crossfit",
    "Cycling",
    "Darts",
    "Dayung",
    "Diving",
    "Dodgeball",
    { canonical: "Esports", aliases: ["E-sports"] },
    "Futsal",
    "Gantole",
    "Gimnastik",
    "Golf",
    "Gulat",
    "Handball",
    "Hiking",
    "Hoki",
    "Hoki Es",
    "Jalan Cepat",
    "Jogging",
    "Judo",
    "Jujitsu",
    // K
    "Karate",
    "Kriket",
    "Kano",
    "Kayak",
    "Kendo",
    "Kickboxing",
    "Kungfu",
    "Kung Fu",
    "Kempo",
    // L-M
    "Lari",
    "Lari Estafet",
    "Lari Gawang",
    "Lari Maraton",
    "Lempar Cakram",
    "Lempar Lembing",
    "Lompat Galah",
    "Lompat Jauh",
    "Lompat Tinggi",
    "Loncat Indah",
    "Memanah",
    "Menembak",
    "Mendaki",
    "Menyelam",
    "Motocross",
    "Muay Thai",
    // P
    "Panahan",
    "Panjat Tebing",
    "Pencak Silat",
    "Polo",
    "Polo Air",
    "Pingpong",
    "Ping Pong",
    "Paralayar",
    "Paralayang",
    "Parkour",
    "Pilates",
    "Padel",
    "Pacuan Kuda",
    // S
    { canonical: "Sepak Bola", aliases: ["Sepakbola", "Soccer"] },
    "Senam",
    "Selancar",
    "Selam",
    "Ski",
    "Skating",
    "Skateboard",
    "Squash",
    "Sofbol",
    "Softball",
    "Sumo",
    "Silat",
    "Sepak Takraw",
    "Snorkeling",
    "Sprint",
    "Snowboard",
    // T
    "Tenis",
    "Tenis Meja",
    "Tinju",
    "Taekwondo",
    "Triatlon",
    "Triathlon",
    "Tolak Peluru",
    "Terjun Payung",
    "Tarik Tambang",
    "Takraw",
    "Trampolin",
    // R-Y
    "Rafting",
    "Renang",
    "Rock Climbing",
    "Roller Skate",
    "Rugby",
    "Running",
    { canonical: "Voli", aliases: ["Volleyball", "Voli Pantai"] },
    "Weightlifting",
    "Windsurfing",
    "Wrestling",
    "Wushu",
    "Yoga",
  ]),
};

export function normalizeAbcWord(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function damerauLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        best = Math.min(best, dp[i - 2]![j - 2]! + 1);
      }
      dp[i]![j] = best;
    }
  }
  return dp[m]![n]!;
}

function getMaxTypoDistance(aLen: number, bLen: number): number {
  const minLen = Math.min(aLen, bLen);
  if (minLen < 5) return 0;
  if (minLen >= 9) return 2;
  return 1;
}

function commonPrefixLength(a: string, b: string): number {
  const limit = Math.min(a.length, b.length);
  let idx = 0;
  while (idx < limit && a[idx] === b[idx]) idx++;
  return idx;
}

function startsWithPrompt(categoryId: AbcCategoryId, letter: string): AbcPrompt {
  const cat = ABC_CATEGORIES[categoryId];
  const up = letter.toUpperCase();
  return {
    id: `${categoryId}-starts-${up}`,
    categoryId,
    ruleType: "starts_with",
    pattern: up,
    badge: up,
    title: `${cat.label} berawalan "${up}"`,
    ruleErrorText: `Jawaban harus berawalan huruf "${up}"!`,
    placeholder: `Ketik ${cat.label} berawalan "${up}"...`,
  };
}

function endsWithPrompt(categoryId: AbcCategoryId, suffix: string): AbcPrompt {
  const cat = ABC_CATEGORIES[categoryId];
  const low = suffix.toLowerCase();
  const up = suffix.toUpperCase();
  const display = low.length > 1 ? `-${low}` : up;
  return {
    id: `${categoryId}-ends-${up}`,
    categoryId,
    ruleType: "ends_with",
    pattern: up,
    badge: `-${up}`,
    title:
      low.length > 1
        ? `${cat.label} berakhiran "${display}"`
        : `${cat.label} berakhiran huruf "${up}"`,
    ruleErrorText: `Jawaban harus berakhiran "${display}"!`,
    placeholder: `Ketik ${cat.label} berakhiran "${display}"...`,
  };
}

function containsPrompt(categoryId: AbcCategoryId, chunk: string): AbcPrompt {
  const cat = ABC_CATEGORIES[categoryId];
  const up = chunk.toUpperCase();
  return {
    id: `${categoryId}-contains-${up}`,
    categoryId,
    ruleType: "contains",
    pattern: up,
    badge: `*${up}*`,
    title:
      up.length > 1
        ? `${cat.label} mengandung "${up}"`
        : `${cat.label} mengandung huruf "${up}"`,
    ruleErrorText: `Jawaban harus mengandung "${up}"!`,
    placeholder: `Ketik ${cat.label} yang mengandung "${up}"...`,
  };
}

function twoWordsPrompt(categoryId: AbcCategoryId): AbcPrompt {
  const cat = ABC_CATEGORIES[categoryId];
  return {
    id: `${categoryId}-two-words`,
    categoryId,
    ruleType: "two_words",
    pattern: "",
    badge: "2 KATA",
    title: `${cat.label} terdiri dari 2 kata`,
    ruleErrorText: "Jawaban harus terdiri dari tepat 2 kata!",
    placeholder: `Ketik ${cat.label} (2 kata)...`,
  };
}

/**
 * Curated prompts mixing classic starts-with and clever ends-with / contains / 2-word rules.
 * Every prompt is verified by unit tests to have at least 8 distinct valid answers.
 */
export const ABC_PROMPTS: readonly AbcPrompt[] = [
  // Classic starts_with prompts
  startsWithPrompt("negara", "A"),
  startsWithPrompt("negara", "B"),
  startsWithPrompt("negara", "I"),
  startsWithPrompt("negara", "K"),
  startsWithPrompt("negara", "L"),
  startsWithPrompt("negara", "M"),
  startsWithPrompt("negara", "N"),
  startsWithPrompt("negara", "P"),
  startsWithPrompt("negara", "S"),
  startsWithPrompt("negara", "T"),

  startsWithPrompt("kota", "A"),
  startsWithPrompt("kota", "B"),
  startsWithPrompt("kota", "J"),
  startsWithPrompt("kota", "K"),
  startsWithPrompt("kota", "L"),
  startsWithPrompt("kota", "M"),
  startsWithPrompt("kota", "P"),
  startsWithPrompt("kota", "S"),
  startsWithPrompt("kota", "T"),

  startsWithPrompt("hewan", "A"),
  startsWithPrompt("hewan", "B"),
  startsWithPrompt("hewan", "G"),
  startsWithPrompt("hewan", "K"),
  startsWithPrompt("hewan", "L"),
  startsWithPrompt("hewan", "M"),
  startsWithPrompt("hewan", "P"),
  startsWithPrompt("hewan", "S"),
  startsWithPrompt("hewan", "T"),

  startsWithPrompt("buah_sayur", "A"),
  startsWithPrompt("buah_sayur", "B"),
  startsWithPrompt("buah_sayur", "J"),
  startsWithPrompt("buah_sayur", "K"),
  startsWithPrompt("buah_sayur", "L"),
  startsWithPrompt("buah_sayur", "M"),
  startsWithPrompt("buah_sayur", "P"),
  startsWithPrompt("buah_sayur", "S"),
  startsWithPrompt("buah_sayur", "T"),

  startsWithPrompt("makanan", "A"),
  startsWithPrompt("makanan", "B"),
  startsWithPrompt("makanan", "C"),
  startsWithPrompt("makanan", "E"),
  startsWithPrompt("makanan", "G"),
  startsWithPrompt("makanan", "K"),
  startsWithPrompt("makanan", "L"),
  startsWithPrompt("makanan", "M"),
  startsWithPrompt("makanan", "N"),
  startsWithPrompt("makanan", "P"),
  startsWithPrompt("makanan", "R"),
  startsWithPrompt("makanan", "S"),
  startsWithPrompt("makanan", "T"),

  startsWithPrompt("benda", "A"),
  startsWithPrompt("benda", "B"),
  startsWithPrompt("benda", "C"),
  startsWithPrompt("benda", "G"),
  startsWithPrompt("benda", "J"),
  startsWithPrompt("benda", "K"),
  startsWithPrompt("benda", "L"),
  startsWithPrompt("benda", "M"),
  startsWithPrompt("benda", "P"),
  startsWithPrompt("benda", "R"),
  startsWithPrompt("benda", "S"),
  startsWithPrompt("benda", "T"),

  startsWithPrompt("profesi", "A"),
  startsWithPrompt("profesi", "B"),
  startsWithPrompt("profesi", "D"),
  startsWithPrompt("profesi", "K"),
  startsWithPrompt("profesi", "M"),
  startsWithPrompt("profesi", "P"),
  startsWithPrompt("profesi", "S"),
  startsWithPrompt("profesi", "T"),

  startsWithPrompt("olahraga", "B"),
  startsWithPrompt("olahraga", "K"),
  startsWithPrompt("olahraga", "L"),
  startsWithPrompt("olahraga", "P"),
  startsWithPrompt("olahraga", "S"),
  startsWithPrompt("olahraga", "T"),

  // Creative ends_with prompts
  endsWithPrompt("negara", "ia"),
  endsWithPrompt("negara", "an"),
  endsWithPrompt("negara", "a"),
  endsWithPrompt("kota", "a"),
  endsWithPrompt("kota", "ng"),
  endsWithPrompt("hewan", "a"),
  endsWithPrompt("hewan", "g"),
  endsWithPrompt("hewan", "k"),
  endsWithPrompt("buah_sayur", "a"),
  endsWithPrompt("buah_sayur", "g"),
  endsWithPrompt("makanan", "a"),
  endsWithPrompt("makanan", "n"),
  endsWithPrompt("benda", "a"),
  endsWithPrompt("benda", "k"),
  endsWithPrompt("profesi", "an"),
  endsWithPrompt("profesi", "r"),

  // Creative contains prompts
  containsPrompt("negara", "R"),
  containsPrompt("kota", "NG"),
  containsPrompt("hewan", "K"),
  containsPrompt("makanan", "NG"),
  containsPrompt("benda", "K"),
  containsPrompt("profesi", "P"),

  // Creative 2-word prompts
  twoWordsPrompt("makanan"),
  twoWordsPrompt("olahraga"),
  twoWordsPrompt("buah_sayur"),
  twoWordsPrompt("benda"),
  twoWordsPrompt("profesi"),
];

export const ABC_PROMPT_BY_ID = new Map<string, AbcPrompt>(
  ABC_PROMPTS.map((p) => [p.id, p])
);

export function matchesPromptRule(
  normalizedWord: string,
  prompt: Pick<AbcPrompt, "ruleType" | "pattern">
): boolean {
  const pat = prompt.pattern.toLowerCase();
  switch (prompt.ruleType) {
    case "starts_with":
      return normalizedWord.startsWith(pat);
    case "ends_with":
      return normalizedWord.endsWith(pat);
    case "contains":
      return normalizedWord.includes(pat);
    case "two_words":
      return normalizedWord.split(" ").filter(Boolean).length === 2;
  }
}

export function getValidEntriesForPrompt(
  prompt: Pick<AbcPrompt, "categoryId" | "ruleType" | "pattern">
): AbcWordEntry[] {
  const entries = ABC_DICTIONARY[prompt.categoryId] ?? [];
  return entries.filter((entry) => {
    const canon = normalizeAbcWord(entry.canonical);
    if (matchesPromptRule(canon, prompt)) return true;
    return Boolean(
      entry.aliases?.some((a) => matchesPromptRule(normalizeAbcWord(a), prompt))
    );
  });
}

export type AbcMatchResult =
  | { ok: true; canonical: string; canonicalKey: string; typoCorrected: boolean }
  | { ok: false; reason: "EMPTY" | "RULE_MISMATCH" | "NOT_IN_DICTIONARY" };

function findBestTypoMatch(
  normalized: string,
  prompt: Pick<AbcPrompt, "categoryId" | "ruleType" | "pattern">,
  candidates: readonly AbcWordEntry[]
): AbcMatchResult | null {
  if (normalized.length < 5) return null;

  let bestMatch: {
    entry: AbcWordEntry;
    canonNorm: string;
    distance: number;
    isAlias: boolean;
    lenDiff: number;
    prefixLen: number;
  } | null = null;

  const consider = (
    entry: AbcWordEntry,
    canonNorm: string,
    targetNorm: string,
    isAlias: boolean
  ) => {
    if (!matchesPromptRule(targetNorm, prompt)) return;
    const maxDist = getMaxTypoDistance(normalized.length, targetNorm.length);
    if (maxDist === 0 || Math.abs(normalized.length - targetNorm.length) > maxDist) {
      return;
    }
    const distance = damerauLevenshtein(normalized, targetNorm);
    if (distance > maxDist) return;

    const lenDiff = Math.abs(normalized.length - targetNorm.length);
    const prefixLen = commonPrefixLength(normalized, targetNorm);

    if (
      !bestMatch ||
      distance < bestMatch.distance ||
      (distance === bestMatch.distance && !isAlias && bestMatch.isAlias) ||
      (distance === bestMatch.distance &&
        isAlias === bestMatch.isAlias &&
        (lenDiff < bestMatch.lenDiff ||
          (lenDiff === bestMatch.lenDiff && prefixLen > bestMatch.prefixLen)))
    ) {
      bestMatch = { entry, canonNorm, distance, isAlias, lenDiff, prefixLen };
    }
  };

  for (const entry of candidates) {
    const canonNorm = normalizeAbcWord(entry.canonical);
    consider(entry, canonNorm, canonNorm, false);
    if (entry.aliases) {
      for (const alias of entry.aliases) {
        consider(entry, canonNorm, normalizeAbcWord(alias), true);
      }
    }
  }

  if (!bestMatch) return null;
  const chosen: { entry: AbcWordEntry; canonNorm: string } = bestMatch;
  return {
    ok: true,
    canonical: chosen.entry.canonical,
    canonicalKey: chosen.canonNorm,
    typoCorrected: true,
  };
}

function isExactInCategory(categoryId: AbcCategoryId, normalized: string): boolean {
  const entries = ABC_DICTIONARY[categoryId] ?? [];
  for (const entry of entries) {
    if (normalizeAbcWord(entry.canonical) === normalized) return true;
    if (entry.aliases?.some((a) => normalizeAbcWord(a) === normalized)) {
      return true;
    }
  }
  return false;
}

export function matchAbcAnswer(
  prompt: Pick<AbcPrompt, "categoryId" | "ruleType" | "pattern">,
  rawInput: string
): AbcMatchResult {
  const normalized = normalizeAbcWord(rawInput);
  if (!normalized || normalized.length < 2) {
    return { ok: false, reason: "EMPTY" };
  }

  const candidates = getValidEntriesForPrompt(prompt);

  if (!matchesPromptRule(normalized, prompt)) {
    // Allow typo recovery for non-starts_with rules (e.g. "Indonesai" for -ia, "nasigoreng" for 2-kata)
    // as long as the input isn't already an exact wrong-rule word in the category.
    if (
      prompt.ruleType !== "starts_with" &&
      !isExactInCategory(prompt.categoryId, normalized)
    ) {
      const recovered = findBestTypoMatch(normalized, prompt, candidates);
      if (recovered) return recovered;
    }
    return { ok: false, reason: "RULE_MISMATCH" };
  }

  // 1. Exact match on canonical or alias
  for (const entry of candidates) {
    const canonNorm = normalizeAbcWord(entry.canonical);
    if (canonNorm === normalized) {
      return {
        ok: true,
        canonical: entry.canonical,
        canonicalKey: canonNorm,
        typoCorrected: false,
      };
    }
    if (entry.aliases) {
      for (const alias of entry.aliases) {
        if (normalizeAbcWord(alias) === normalized) {
          return {
            ok: true,
            canonical: entry.canonical,
            canonicalKey: canonNorm,
            typoCorrected: false,
          };
        }
      }
    }
  }

  // 2. Typo auto-correction (Damerau-Levenshtein: 1 edit for 5-8 chars, up to 2 edits for 9+ chars)
  const typoMatch = findBestTypoMatch(normalized, prompt, candidates);
  if (typoMatch) return typoMatch;

  return { ok: false, reason: "NOT_IN_DICTIONARY" };
}

export function getAbcTurnDurationMs(rallyCount: number): number {
  if (rallyCount >= 10) return ABC_FAST_TURN_MS;
  if (rallyCount >= 5) return ABC_MID_TURN_MS;
  return ABC_BASE_TURN_MS;
}

/* -------------------------------------------------------------------------- */
/*  ENGINE / VIEW / ACTION TYPES                                              */
/* -------------------------------------------------------------------------- */

export type Abc5DasarPhase = "PLAYING" | "ROUND_END" | "MATCH_END";

export type Abc5DasarAction =
  | { type: "SUBMIT_WORD"; word: string }
  | { type: "SURRENDER_ROUND" }
  | { type: "NEXT_ROUND" };

export interface AbcPlayedWord {
  word: string;
  canonicalKey: string;
  playerId: string;
  typoCorrected: boolean;
}

export interface AbcRoundSummary {
  roundNumber: number;
  categoryId: AbcCategoryId;
  promptTitle: string;
  loserId: string;
  winnerId: string;
  reason: "TIMEOUT" | "SURRENDER" | "EXHAUSTED";
  rallyCount: number;
  sampleUnusedWords: string[];
}

export interface Abc5DasarView {
  phase: Abc5DasarPhase;
  roundNumber: number;
  maxLives: number;
  lives: Record<string, number>;
  promptId: string;
  categoryId: AbcCategoryId;
  categoryLabel: string;
  categoryHint: string;
  ruleType: AbcRuleType;
  pattern: string;
  promptBadge: string;
  promptTitle: string;
  promptRuleError: string;
  promptPlaceholder: string;
  activePlayerId: string;
  turnDeadlineAt: number | null;
  turnDurationMs: number;
  usedWords: AbcPlayedWord[];
  longestRally: number;
  totalWordsPlayed: Record<string, number>;
  readyForNextRound: Record<string, boolean>;
  lastRoundSummary: AbcRoundSummary | null;
  winnerId: string | null;
}
