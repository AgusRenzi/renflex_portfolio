// Fotos ilustrativas de cada modelo (Wikimedia Commons, licencias libres).
// Se usan para lo que no está en stock: nunca son la unidad real, por eso van marcadas.

// Por categoría: el primer patrón que coincide con el nombre del modelo elige la foto
const RULES = {
  iphone: [
    [/18 Pro/, 'iphone-18-pro'],
    [/17 Pro/, 'iphone-17-pro'],
    [/iPhone Air/, 'iphone-air'],
    [/iPhone 17/, 'iphone-17'],
    [/16e/, 'iphone-16e'],
    [/16 Pro/, 'iphone-16-pro'],
    [/iPhone 16/, 'iphone-16'],
    [/15 Pro/, 'iphone-15-pro'],
    [/iPhone 15/, 'iphone-15'],
    [/14 Pro/, 'iphone-14-pro'],
    [/iPhone 14/, 'iphone-14'],
    [/13 Pro/, 'iphone-13-pro'],
    [/iPhone 13/, 'iphone-13'],
    [/12 Pro/, 'iphone-12-pro'],
    [/iPhone 12/, 'iphone-12'],
    [/11 Pro/, 'iphone-11-pro'],
    [/iPhone 11/, 'iphone-11'],
    [/SE/, 'iphone-se'],
  ],
  mac: [
    [/Neo/, 'macbook-neo'],
    [/Air M1/, 'macbook-air-m1'],
    [/MacBook Air/, 'macbook-air'],
    [/Pro 13"/, 'macbook-pro-13'],
    [/MacBook Pro/, 'macbook-pro'],
    [/iMac/, 'imac'],
    [/mini M4/, 'mac-mini-m4'],
    [/Mac mini/, 'mac-mini'],
    [/Studio/, 'mac-studio'],
  ],
  ipad: [
    [/9\.ª gen/, 'ipad'],
    [/mini/, 'ipad-mini'],
    [/Air/, 'ipad-air'],
    [/Pro/, 'ipad-pro'],
    [/iPad/, 'ipad-10'],
  ],
  consolas: [
    [/Pro/, 'ps5-pro'],
    [/Slim/, 'ps5-slim'],
    [/PS5/, 'ps5'],
  ],
};

/** Foto ilustrativa de un modelo del catálogo, o null si no hay. */
export function genericPhoto(slug, name) {
  const hit = RULES[slug]?.find(([re]) => re.test(name));
  return hit ? `/fotos/modelos/${hit[1]}.webp` : null;
}

// Autor, licencia y página de cada foto (lo piden las licencias CC)
export const PHOTO_CREDITS = {
  "imac": [
    "Jelican9",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:M1_iMac_blue_model_(cropped).jpg"
  ],
  "ipad": [
    "Captainmorlypogi1959",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPad_9th_Generation_2024.jpg"
  ],
  "ipad-10": [
    "Captainmorlypogi1959",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPad_10th_Generation_2024.jpg"
  ],
  "ipad-air": [
    "Captainmorlypogi1959",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPad_Air_5th_Generation_2024.jpg"
  ],
  "ipad-mini": [
    "Kyu3a",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPad_Mini_6_-_1.jpg"
  ],
  "ipad-pro": [
    "Autor en Wikimedia Commons",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPad_Pro_M4_11-inch.jpeg"
  ],
  "iphone-11": [
    "メイド理世",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Back_view_of_iPhone_11_white.jpg"
  ],
  "iphone-11-pro": [
    "Dllu",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Scan_of_back_of_iPhone_11_Pro_Max_Space_Grey.jpg"
  ],
  "iphone-12": [
    "茅野ふたば",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPhone_12_Green_128g.jpg"
  ],
  "iphone-12-pro": [
    "茅野ふたば",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPhone_12_Pro_Pacific_Blue_256g.jpg"
  ],
  "iphone-13": [
    "Kskhh",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPhone_13.jpg"
  ],
  "iphone-13-pro": [
    "Hajoon0102",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Back_of_the_iPhone_13_Pro.jpg"
  ],
  "iphone-14": [
    "メイド理世",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Back_view_of_iPhone_14_Blue.jpg"
  ],
  "iphone-14-pro": [
    "メイド理世",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Back_view_of_iPhone_14_Pro_Max_Deep_Purple.jpg"
  ],
  "iphone-15": [
    "メイド理世",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Back_view_of_iPhone_15_Blue.jpg"
  ],
  "iphone-15-pro": [
    "メイド理世",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Back_view_of_iPhone_15_Pro_Max_Natural_Titanium.jpg"
  ],
  "iphone-16": [
    "メイド理世",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Back_view_of_iPhone_16_Ultramarine.jpg"
  ],
  "iphone-16-pro": [
    "メイド理世",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Back_view_of_iPhone_16_Pro_White_Titanium.jpg"
  ],
  "iphone-16e": [
    "茅野ふたば",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPhone_16e_black_rear_view.jpg"
  ],
  "iphone-17": [
    "Eugen Prostakov",
    "CC BY 4.0",
    "https://commons.wikimedia.org/wiki/File:IPhone_17_(Lavender).png"
  ],
  "iphone-17-pro": [
    "Ahmad Ali Karim",
    "CC0",
    "https://commons.wikimedia.org/wiki/File:Cosmic_Orange_iPhone_17_Pro_Max.jpg"
  ],
  "iphone-18-pro": [
    "Farragutful",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPhone_18_Pro_-_black_01.jpg"
  ],
  "iphone-air": [
    "Ahmad Ali Karim",
    "CC0",
    "https://commons.wikimedia.org/wiki/File:Sky_Blue_iPhone_Air.jpg"
  ],
  "iphone-se": [
    "Seth Whales",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:IPhone_SE_(2020)_Product_Red.jpg"
  ],
  "mac-mini": [
    "LaptopMedia",
    "CC BY 3.0",
    "https://commons.wikimedia.org/wiki/File:Mac_Mini_fifth_generation_M1.png"
  ],
  "mac-mini-m4": [
    "Seasider53",
    "CC BY 4.0",
    "https://commons.wikimedia.org/wiki/File:Mac_mini_2024_M4.jpg"
  ],
  "mac-studio": [
    "KKPCW",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Mac_Studio_-_1.jpg"
  ],
  "macbook-air": [
    "KKPCW（Kyu3）",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:M2_Macbook_Air_Starlight_model.jpg"
  ],
  "macbook-air-m1": [
    "L",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Macbook_Air_M1_Silver_PNG.png"
  ],
  "macbook-neo": [
    "Padgriffin",
    "CC BY 4.0",
    "https://commons.wikimedia.org/wiki/File:MacBook_Neo_in_Citrus.jpg"
  ],
  "macbook-pro": [
    "Premeditated",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:MacBook_Pro_16_(M1_Pro,_2021)_-_Wikipedia_(cropped).jpg"
  ],
  "macbook-pro-13": [
    "Yagya Parihar",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:MacBook_Pro_13_(M1,_2020).jpg"
  ],
  "ps5": [
    "Soberian (this retouched file)Osh33m (original photograph)",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:PlayStation_5_and_DualSense_with_transparent_background.png"
  ],
  "ps5-pro": [
    "BeatEmUps",
    "CC BY 3.0",
    "https://commons.wikimedia.org/wiki/File:PlayStation_5_Pro_no_disc_drive.jpg"
  ],
  "ps5-slim": [
    "Back to our history",
    "CC0",
    "https://commons.wikimedia.org/wiki/File:Playstation_5_mod%C3%A8le_slim_(%C3%A9dition_standard_avec_lecteur_de_disque_amovible.png"
  ]
};
