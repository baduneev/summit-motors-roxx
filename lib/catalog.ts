export type Vehicle = {
  slug: string;
  name: string;
  description: string;
  images: string[];
  interior: string[];
  specs: Record<string, string>;
  colors: string[];
  variants: { name: string; price: number }[];
  safety: string[];
  seats: number;
  fuels: string[];
  transmissions: string[];
  published: boolean;
};
export const palette: Record<string, string> = {
  "Everest White": "#dededa",
  "Stealth Black": "#191a1d",
  "Deep Forest": "#30443a",
  "Tango Red": "#ae101f",
  "Metallic Grey": "#767879",
  "Desert Sand": "#b49c74",
  "Midnight Blue": "#1a3154",
  Bronze: "#91664d",
};
function car(
  slug: string,
  name: string,
  description: string,
  seats: number,
  fuel: string,
  variants: [string, number][],
  colors: string[],
  specs: Record<string, string>,
  safety: string[],
  transmissions = ["Manual", "Automatic"],
): Vehicle {
  const pics = [0, 1, 2, 3].map((i) => "/cars/" + slug + "-" + i + ".webp");
  return {
    slug,
    name,
    description,
    published: true,
    seats,
    fuels: [fuel],
    transmissions,
    variants: variants.map(([name, price]) => ({ name, price })),
    colors,
    specs,
    safety,
    images: pics.slice(0, 2),
    interior: pics.slice(2),
  };
}
export const seed: Vehicle[] = [
  car(
    "thar-roxx",
    "Thar ROXX",
    "Five doors, a low-range transfer case and room for five. Take the long way back from the hills.",
    5,
    "Diesel",
    [
      ["AX7L 4×4 AT", 9850000],
      ["MX5 4×4 MT", 8350000],
      ["AX7L 4×4 MT", 9450000],
    ],
    Object.keys(palette).slice(0, 6),
    {
      Engine: "2.2 L mHawk",
      "Max power": "128.6 kW",
      "Max torque": "370 Nm",
      Drivetrain: "4×4",
      Clearance: "226 mm",
      Gearbox: "6-speed automatic",
    },
    ["Six airbags", "Electronic stability control", "ABS with EBD"],
  ),
  car(
    "scorpio-n",
    "Scorpio N",
    "Seven seats and selectable four-wheel drive for a full house on mountain roads.",
    7,
    "Diesel",
    [
      ["Z8 4WD MT", 9000000],
      ["Z8L 4WD AT", 10500000],
    ],
    ["Deep Forest", "Stealth Black", "Everest White"],
    {
      Engine: "2.2 L mHawk",
      "Max power": "128.6 kW",
      "Max torque": "400 Nm",
      Drivetrain: "4×4",
    },
    ["Six airbags", "Electronic stability control"],
  ),
  car(
    "xuv700",
    "XUV700",
    "A turbo petrol engine, twin displays and three rows of seating for days on the highway.",
    7,
    "Petrol",
    [
      ["AX5 MT", 8775000],
      ["AX7L AT", 11300000],
    ],
    ["Midnight Blue", "Everest White", "Metallic Grey"],
    {
      Engine: "2.0 L mStallion",
      "Max power": "200 PS",
      "Max torque": "380 Nm",
      Drivetrain: "FWD",
    },
    ["Up to seven airbags", "Driver assistance systems"],
  ),
  car(
    "xuv-3xo",
    "XUV 3XO",
    "A compact five-seater with a turbocharged engine for city streets and weekend detours.",
    5,
    "Petrol",
    [
      ["MX2 Pro MT", 4995000],
      ["AX5 MT", 5750000],
    ],
    ["Tango Red", "Everest White", "Stealth Black"],
    {
      Engine: "1,197 cc turbo",
      "Max power": "82 kW",
      "Max torque": "200 Nm",
      Drivetrain: "2WD",
    },
    ["Front and rear disc brakes", "Front anti-roll bar"],
    ["Manual"],
  ),
  car(
    "be-6",
    "BE 6",
    "A driver-focused electric crossover with a sculpted cockpit and rear-wheel drive.",
    5,
    "Electric",
    [
      ["Pack One Above 59 kWh", 5700000],
      ["Pack Two 59 kWh", 6500000],
    ],
    ["Bronze", "Stealth Black", "Everest White"],
    {
      Battery: "59 kWh",
      "Max power": "99 kW",
      "Max torque": "380 Nm",
      Drivetrain: "RWD",
    },
    ["Up to seven airbags", "Reinforced passenger cell"],
    ["Automatic"],
  ),
  car(
    "xev-9e",
    "XEV 9e",
    "A long, sweeping roofline frames a spacious electric cabin with a panoramic display.",
    5,
    "Electric",
    [
      ["Pack Two 59 kWh", 6900000],
      ["Pack Three 79 kWh", 8900000],
    ],
    ["Everest White", "Tango Red", "Stealth Black"],
    {
      Battery: "59 or 79 kWh",
      "Max power": "99 or 199 kW",
      "Max torque": "380 Nm",
      Drivetrain: "RWD",
    },
    ["Up to seven airbags", "Driver assistance systems"],
    ["Automatic"],
  ),
];
export const money = (n: number) =>
  "NPR " + Math.round(n).toLocaleString("en-IN");
export const fromPrice = (v: Vehicle) =>
  Math.min(...v.variants.map((x) => x.price));
export const dealer = {
  name: process.env.NEXT_PUBLIC_DEALER_NAME || "Summit Motors",
  phone: process.env.NEXT_PUBLIC_DEALER_PHONE,
  whatsapp: process.env.NEXT_PUBLIC_DEALER_WHATSAPP,
  address: process.env.NEXT_PUBLIC_DEALER_ADDRESS,
  hours: process.env.NEXT_PUBLIC_DEALER_HOURS,
  showrooms: (process.env.NEXT_PUBLIC_SHOWROOMS || "Arrange with advisor")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
};
