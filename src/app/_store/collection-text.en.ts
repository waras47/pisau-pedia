interface CollectionText {
  title: string;
  description?: string;
}

// Category descriptions in the admin panel are Indonesian only, so the English
// pages take theirs from here, by slug. A category that is not listed shows its
// admin name without a description.
const ENGLISH_TEXT: Record<string, CollectionText> = {
  knives: {
    title: "Japanese-Style Kitchen Knives",
    description:
      "Gyuto, K-tip gyuto, bunka, petty, slicer, deba, yanagiba, honesuki and more: Japanese knife shapes from Pisaupedia in Indonesia.",
  },
  accessories: {
    title: "Kitchen Accessories",
    description: "Cutting boards, knife care, and kitchen tools that earn their keep.",
  },
  "new-arrivals": {
    title: "New Arrivals",
    description: "The latest additions to the catalog.",
  },
  sale: {
    title: "On Sale",
    description: "Selected knives and accessories at a reduced price, while stock lasts.",
  },
  bestsellers: {
    title: "Bestsellers",
    description: "Our best-selling knives and accessories.",
  },
  "multi-purpose": {
    title: "Multi-Purpose Knives",
    description:
      "Gyuto, K-tip gyuto, bunka and kiritsuke: all-round knives for slicing, chopping and everyday prep.",
  },
  slicing: {
    title: "Slicing & Sashimi Knives",
    description:
      "Slicer, yanagiba and Taiwan tuna knives for thin, clean slices of meat and fish.",
  },
  gyuto: {
    title: "Gyuto Knives",
    description: "The Japanese chef's knife: one blade for meat, fish and vegetables.",
  },
  "k-tip-gyuto": {
    title: "K-Tip Gyuto Knives",
    description: "A gyuto with an angled kiritsuke-style tip for precise cuts.",
  },
  slicer: {
    title: "Slicer / Sujihiki Knives",
    description: "Long, slim blades for thin, even slices of meat and fish.",
  },
  bunka: {
    title: "Bunka Knives",
    description: "A Japanese all-purpose knife with an angled tip for detailed work.",
  },
  petty: {
    title: "Petty Knives",
    description: "Small, agile knives for peeling, trimming and other detailed prep.",
  },
  deba: {
    title: "Deba Knives",
    description: "Thick, heavy blades for breaking down whole fish.",
  },
  yanagiba: {
    title: "Yanagiba Knives",
    description: "The traditional Japanese slicing knife for sashimi and sushi.",
  },
  honesuki: {
    title: "Honesuki Knives",
    description: "Japanese boning knives for poultry and smaller cuts of meat.",
  },
  kiritsuke: {
    title: "Kiritsuke Knives",
    description: "Long knives with an angled tip, for slicing and precise cuts.",
  },
  taiwan: {
    title: "Taiwan Tuna Knives",
    description: "Taiwanese-style knives made for cutting fish, tuna in particular.",
  },
  sakimaru: {
    title: "Sakimaru Knives",
    description: "Long sashimi knives with a curved, sword-like tip.",
  },
  bread: {
    title: "Bread Knives",
    description: "Serrated knives for crusty loaves and soft bread.",
  },
  "outdoor-knife": {
    title: "Outdoor & Butcher Knives",
    description: "Knives for camping, outdoor use and butchery.",
  },
  "knife-blades": {
    title: "Knife Blades",
    description:
      "Blades without a handle, for a custom build or to replace an old blade.",
  },
  "knife-handles": {
    title: "Knife Handles",
    description: "Replacement handles for your knife or for a custom build.",
  },
  sets: { title: "Knife Sets", description: "Complete knife sets for your kitchen." },
  "sharpening-stones": {
    title: "Sharpening Stones",
    description: "Whetstones for sharpening and finishing kitchen knives.",
  },
  "diamond-stones": {
    title: "Diamond Stones",
    description: "Diamond sharpening stones for hard steels.",
  },
  "flattening-stones": {
    title: "Flattening Stones",
    description: "Stones that keep your whetstones flat.",
  },
  "stone-holders": {
    title: "Stone Holders",
    description: "Holders that keep the stone steady while you sharpen.",
  },
  strops: {
    title: "Leather Strops",
    description: "Leather strops for finishing and polishing an edge.",
  },
  "cutting-boards": {
    title: "Cutting Boards",
    description: "Cutting boards that are gentle on your knife's edge.",
  },
  "knife-bags": {
    title: "Knife Bags & Rolls",
    description: "Bags and rolls for storing and carrying knives safely.",
  },
  scissors: {
    title: "Kitchen Scissors",
    description: "Quality scissors for the kitchen.",
  },
  peelers: {
    title: "Peelers & Graters",
    description: "Peelers and graters for the kitchen.",
  },
  chopsticks: {
    title: "Chopsticks",
    description: "Chopsticks for cooking and for the table.",
  },
};

/** English heading and description for a listing; `name` is its name in the admin panel. */
export function englishCollectionText(slug: string, name: string): CollectionText {
  return ENGLISH_TEXT[slug.toLowerCase()] ?? { title: name };
}
