import type { BoardId } from "./model";

/**
 * Byte Board classifier.
 *
 * Every topic board has three weighted dictionaries:
 *   - strong: words / phrases that almost always mean this board (3 points)
 *   - weak:   words that hint at the board but are common in normal speech (1 point)
 *   - tags:   hashtags that mean this board (4 points, matched exactly)
 *
 * Terms match on strict word boundaries, never as substrings, so "ai" can't
 * fire inside "said" or "again" and "art" can't fire inside "start". Each
 * distinct term counts once, so repeating a word doesn't stack points.
 *
 * "cuts" (Loopable Stuff) has no dictionary: it is the fallback for a video
 * that doesn't reach the score threshold on any of the 31 topic boards.
 */

type Dictionary = { strong: string[]; weak?: string[]; tags?: string[] };

export const FALLBACK_BOARD: BoardId = "cuts";
const THRESHOLD = 3;

const DICTIONARIES: Record<Exclude<BoardId, "cuts">, Dictionary> = {
  gaming: {
    strong: ["gaming", "gamer", "gameplay", "videogame", "video game", "xbox", "playstation", "ps5", "ps4", "nintendo", "switch 2", "steam deck", "speedrun", "esports", "twitch stream", "minecraft", "fortnite", "elden ring", "zelda", "pokemon", "mario", "valorant", "league of legends", "call of duty", "roblox", "baldur's gate", "indie game", "gamedev", "game dev", "boss fight", "pixel art game", "retro gaming", "let's play", "unreal engine", "godot"],
    weak: ["game", "games", "controller", "console", "level", "boss", "respawn", "loot", "pvp", "fps", "rpg", "mmo", "co-op", "multiplayer"],
    tags: ["gaming", "gamer", "videogames", "games", "gamedev", "indiegame", "indiedev", "ps5share", "nintendoswitch", "xboxshare", "screenshotsaturday", "speedrun", "retrogaming", "pcgaming", "steamdeck"],
  },
  comedy: {
    strong: ["comedy", "comedian", "stand-up", "standup", "stand up comedy", "funniest", "hilarious", "lmao", "lmfao", "roflmao", "punchline", "dad joke", "i'm crying", "im crying", "dying laughing"],
    weak: ["funny", "joke", "jokes", "lol", "laugh", "laughing", "humor", "humour", "prank"],
    tags: ["comedy", "funny", "standup", "humor", "humour", "lol", "jokes"],
  },
  skits: {
    strong: ["skit", "sketch comedy", "comedy sketch", "pov:", "acting out", "when your mom", "when you're", "me when", "roleplay", "parody", "impression of", "character bit"],
    weak: ["sketch", "pov", "scene", "bit"],
    tags: ["skit", "skits", "sketchcomedy", "pov", "parody"],
  },
  music: {
    strong: ["music", "song", "songs", "album", "single out", "new track", "guitar", "bass guitar", "drums", "drummer", "piano", "synth", "synthesizer", "singer", "singing", "vocals", "rapper", "hip hop", "hip-hop", "rap verse", "concert", "live set", "band", "banger", "cover song", "acoustic", "orchestra", "violin", "producer", "beat making", "beatmaking", "jam session", "riff", "chorus", "lyrics"],
    weak: ["track", "beat", "tune", "melody", "gig", "tour", "mix", "remix", "dj"],
    tags: ["music", "musician", "newmusic", "guitar", "piano", "drums", "hiphop", "rap", "livemusic", "synth", "jazz", "metal", "punk", "indiemusic", "producer"],
  },
  soundbytes: {
    strong: ["soundbyte", "sound byte", "soundbite", "sound bite", "sound effect", "sound effects", "sfx", "foley", "sound design", "audio clip", "voice clip", "this sound", "the sound it makes", "earworm"],
    weak: ["sound", "sounds", "audio", "noise", "noises", "voice"],
    tags: ["soundbyte", "soundbite", "sounddesign", "sfx", "foley", "audio"],
  },
  movies: {
    strong: ["movie", "movies", "film", "films", "cinema", "box office", "trailer", "director's cut", "blockbuster", "screenplay", "filmmaker", "filmmaking", "short film", "letterboxd", "oscars", "a24", "marvel", "star wars", "pixar", "criterion", "movie scene", "film scene"],
    weak: ["scene", "director", "actor", "actress", "sequel", "premiere", "screening"],
    tags: ["movies", "movie", "film", "films", "cinema", "filmmaking", "shortfilm", "filmsky", "moviesky"],
  },
  tv: {
    strong: ["tv show", "television", "episode", "season finale", "season premiere", "sitcom", "series finale", "netflix", "hbo", "hulu", "disney+", "prime video", "apple tv", "showrunner", "the office", "binge watch", "binge-watch", "reality tv", "late night show", "talk show", "anime episode"],
    weak: ["series", "season", "show", "recap", "spoilers", "finale"],
    tags: ["tv", "television", "tvshow", "tvsky", "netflix", "hbo", "realitytv"],
  },
  night: {
    strong: ["late night", "midnight", "3am", "3 am", "2am", "2 am", "after dark", "night shift", "night drive", "nightlife", "city lights", "neon lights", "full moon", "starry night", "night sky"],
    weak: ["night", "tonight", "nighttime", "moon", "dark", "insomnia", "sleepless"],
    tags: ["night", "nightlife", "latenight", "midnight", "nightsky", "nightphotography", "moon"],
  },
  gear: {
    strong: ["tech", "technology", "gadget", "gadgets", "iphone", "android", "smartphone", "laptop", "macbook", "pc build", "gaming pc", "keyboard", "mechanical keyboard", "gpu", "cpu", "raspberry pi", "arduino", "unboxing", "tech review", "camera gear", "headphones", "3d printer", "3d printing", "linux", "software", "coding", "programming", "developer", "javascript", "python", "open source"],
    weak: ["device", "hardware", "battery", "charger", "screen", "app", "update", "setup", "specs", "code"],
    tags: ["tech", "technology", "gadgets", "linux", "programming", "coding", "3dprinting", "arduino", "raspberrypi", "opensource", "webdev", "devsky"],
  },
  ai: {
    strong: ["artificial intelligence", "machine learning", "deep learning", "neural network", "llm", "llms", "chatgpt", "gpt-4", "gpt-5", "openai", "anthropic", "claude", "gemini", "midjourney", "stable diffusion", "dall-e", "sora", "runway gen", "generative ai", "gen ai", "ai-generated", "ai generated", "ai video", "ai art", "deepfake", "text-to-video", "prompt engineering"],
    weak: ["model", "prompt", "algorithm", "chatbot", "robot", "automation"],
    tags: ["ai", "aiart", "generativeai", "genai", "machinelearning", "llm", "chatgpt", "midjourney", "stablediffusion", "artificialintelligence", "aivideo"],
  },
  art: {
    strong: ["artist", "artwork", "art process", "drawing", "painting", "sketchbook", "illustration", "illustrator", "watercolor", "watercolour", "oil painting", "acrylic", "digital art", "procreate", "speedpaint", "speed paint", "sculpture", "ceramics", "pottery", "mural", "graffiti", "calligraphy", "printmaking", "linocut", "comic art", "character design", "fan art", "fanart", "timelapse drawing", "concept art", "pixel art"],
    weak: ["art", "paint", "draw", "drew", "canvas", "brush", "ink", "sketch", "gallery", "commission"],
    tags: ["art", "artist", "artwork", "drawing", "painting", "illustration", "digitalart", "sketch", "fanart", "procreate", "pixelart", "artsky", "mastoart", "traditionalart", "pottery", "ceramics"],
  },
  loops: {
    strong: ["seamless loop", "perfect loop", "infinite loop", "looping animation", "loop animation", "satisfying loop", "endless loop", "cinemagraph", "gif loop", "on loop", "boomerang"],
    weak: ["loop", "loops", "looping", "satisfying", "hypnotic", "mesmerizing", "mesmerising", "oddly satisfying"],
    tags: ["loop", "loops", "perfectloop", "seamlessloop", "cinemagraph", "oddlysatisfying", "satisfying"],
  },
  field: {
    strong: ["hiking", "hike", "camping", "trail", "backpacking", "outdoors", "great outdoors", "storm chasing", "storm chaser", "thunderstorm", "lightning strike", "tornado", "snowstorm", "blizzard", "field recording", "fieldwork", "off-grid", "overlanding", "mountain trail", "fishing trip", "kayaking", "climbing"],
    weak: ["outdoor", "outside", "weather", "storm", "rain", "snow", "fog", "wind", "field", "meadow", "farm"],
    tags: ["outdoors", "hiking", "camping", "weather", "storm", "stormchasing", "wx", "fieldrecording", "optoutside"],
  },
  sports: {
    strong: ["sports", "football", "soccer", "basketball", "baseball", "hockey", "nfl", "nba", "mlb", "nhl", "mls", "premier league", "champions league", "world cup", "touchdown", "home run", "slam dunk", "hat trick", "tennis", "golf", "boxing", "ufc", "mma", "wrestling", "f1", "formula 1", "olympics", "skateboarding", "skateboard", "skatepark", "surfing", "snowboarding", "cricket", "rugby", "volleyball", "athlete"],
    weak: ["goal", "match", "game day", "gameday", "team", "score", "playoffs", "season", "coach", "fan", "fans", "stadium", "highlight", "highlights"],
    tags: ["sports", "football", "soccer", "nba", "nfl", "mlb", "nhl", "f1", "ufc", "tennis", "golf", "skateboarding", "surfing", "olympics", "wrestling"],
  },
  food: {
    strong: ["food", "recipe", "recipes", "cooking", "baking", "chef", "kitchen", "dinner", "breakfast", "lunch", "dessert", "pizza", "pasta", "burger", "sushi", "ramen", "tacos", "bbq", "barbecue", "grilling", "sourdough", "bread", "cake", "cookies", "coffee", "espresso", "latte art", "cocktail", "street food", "foodie", "air fryer", "meal prep"],
    weak: ["eat", "eating", "delicious", "tasty", "yummy", "snack", "meal", "cook", "bake", "pan", "oven", "restaurant"],
    tags: ["food", "foodie", "recipe", "cooking", "baking", "foodsky", "sourdough", "coffee", "streetfood", "vegan", "bbq"],
  },
  cars: {
    strong: ["car", "cars", "supercar", "sports car", "muscle car", "jdm", "drift", "drifting", "racing", "race car", "motorsport", "nascar", "rally", "track day", "dyno", "turbo", "v8", "v12", "exhaust", "engine swap", "tesla", "porsche", "ferrari", "lamborghini", "bmw", "mustang", "corvette", "motorcycle", "motorbike", "dirt bike", "car meet", "car show", "dashcam"],
    weak: ["engine", "drive", "driving", "road", "highway", "vehicle", "truck", "garage", "mechanic", "wheels", "horsepower"],
    tags: ["cars", "car", "carsofbluesky", "jdm", "drift", "motorsport", "racing", "motorcycle", "carspotting", "dashcam"],
  },
  pets: {
    strong: ["dog", "dogs", "puppy", "puppies", "doggo", "pupper", "cat", "cats", "kitten", "kittens", "kitty", "my cat", "my dog", "rescue dog", "rescue cat", "hamster", "guinea pig", "bunny", "rabbit", "parrot", "budgie", "ferret", "corgi", "golden retriever", "husky", "pitbull", "tabby", "good boy", "good girl", "zoomies"],
    weak: ["pet", "pets", "paw", "paws", "fur", "meow", "woof", "bark", "purr", "vet"],
    tags: ["dog", "dogs", "dogsofbluesky", "cat", "cats", "catsofbluesky", "caturday", "pets", "puppy", "kitten", "petsofbluesky"],
  },
  fashion: {
    strong: ["fashion", "outfit", "outfits", "ootd", "outfit of the day", "streetwear", "runway", "catwalk", "fashion week", "thrift haul", "thrifted", "lookbook", "get ready with me", "grwm", "makeup", "skincare", "hairstyle", "sneakers", "sneakerhead", "designer", "couture", "cosplay"],
    weak: ["style", "styling", "fit", "fits", "wear", "wearing", "dress", "jacket", "shoes", "drip", "aesthetic"],
    tags: ["fashion", "ootd", "outfit", "streetwear", "style", "thrift", "makeup", "grwm", "cosplay", "sneakers"],
  },
  dance: {
    strong: ["dance", "dancing", "dancer", "dancers", "choreography", "choreo", "dance routine", "dance challenge", "ballet", "hip hop dance", "breakdance", "breaking", "breakdancing", "salsa", "tango", "k-pop dance", "kpop dance", "tap dance", "contemporary dance", "dance battle", "twerk"],
    weak: ["moves", "routine", "groove", "eight count", "8 count"],
    tags: ["dance", "dancing", "dancer", "choreography", "ballet", "breaking", "dancechallenge", "kpopdance"],
  },
  horror: {
    strong: ["horror", "horror movie", "scary", "creepy", "creepypasta", "haunted", "ghost", "ghosts", "paranormal", "jumpscare", "jump scare", "spooky", "halloween", "zombie", "zombies", "slasher", "demon", "possessed", "nightmare fuel", "found footage", "liminal space", "analog horror", "cryptid"],
    weak: ["fear", "terrifying", "eerie", "unsettling", "screams", "blood"],
    tags: ["horror", "scary", "spooky", "halloween", "paranormal", "creepy", "horrorsky", "horrorfam", "analoghorror"],
  },
  anime: {
    strong: ["anime", "manga", "otaku", "crunchyroll", "studio ghibli", "ghibli", "one piece", "naruto", "jujutsu kaisen", "demon slayer", "attack on titan", "dragon ball", "my hero academia", "chainsaw man", "spy x family", "frieren", "sailor moon", "evangelion", "isekai", "shonen", "shounen", "waifu", "vtuber", "anime opening", "amv", "animation"],
    weak: ["episode", "opening", "op", "manhwa", "webtoon", "chibi", "kawaii"],
    tags: ["anime", "manga", "animeart", "ghibli", "vtuber", "amv", "animation", "onepiece", "jjk"],
  },
  travel: {
    strong: ["travel", "traveling", "travelling", "traveler", "trip", "road trip", "vacation", "holiday", "backpacker", "itinerary", "airport", "flight", "plane", "train ride", "tokyo", "paris", "london", "new york", "rome", "iceland", "bali", "japan trip", "wanderlust", "tourist", "sightseeing", "travel vlog", "hotel", "hostel", "cruise"],
    weak: ["visit", "visited", "visiting", "explore", "exploring", "journey", "abroad", "destination", "views"],
    tags: ["travel", "traveling", "travelphotography", "wanderlust", "roadtrip", "vacation", "japan", "iceland", "travelsky"],
  },
  diy: {
    strong: ["diy", "do it yourself", "how to make", "homemade", "handmade", "woodworking", "woodwork", "carpentry", "home improvement", "renovation", "restoration", "restore", "upcycle", "upcycling", "crafts", "crafting", "knitting", "crochet", "sewing", "embroidery", "leathercraft", "welding", "blacksmith", "forging", "repair", "fixing", "tutorial", "life hack", "lifehack", "maker"],
    weak: ["build", "built", "building", "make", "made", "tool", "tools", "workshop", "project", "fix", "hack"],
    tags: ["diy", "woodworking", "crafts", "crochet", "knitting", "sewing", "maker", "restoration", "handmade", "repair", "upcycling"],
  },
  science: {
    strong: ["science", "scientist", "physics", "chemistry", "biology", "astronomy", "astrophysics", "space", "nasa", "spacex", "rocket launch", "rocket", "telescope", "jwst", "mars", "planet", "galaxy", "experiment", "lab", "laboratory", "microscope", "molecule", "dna", "fossil", "dinosaur", "geology", "volcano", "earthquake", "engineering", "research", "study shows", "climate change"],
    weak: ["data", "theory", "discovery", "demo", "math", "mathematics", "atoms", "energy", "orbit"],
    tags: ["science", "physics", "chemistry", "biology", "astronomy", "space", "nasa", "stem", "scicomm", "sciencesky", "paleontology", "geology", "engineering"],
  },
  nature: {
    strong: ["nature", "wildlife", "wild animals", "bird", "birds", "birding", "birdwatching", "bird watching", "ocean", "sea life", "whale", "dolphin", "shark", "forest", "rainforest", "waterfall", "river", "lake", "mountains", "sunset", "sunrise", "flowers", "garden", "gardening", "insect", "insects", "butterfly", "bees", "deer", "fox", "bear", "owl", "eagle", "frog", "jellyfish", "national park", "macro"],
    weak: ["trees", "tree", "leaves", "wild", "water", "beach", "waves", "sky", "clouds", "plants", "plant"],
    tags: ["nature", "wildlife", "birds", "birding", "birdsky", "naturephotography", "gardening", "ocean", "flowers", "sunset", "insects", "macro", "plants", "landscape"],
  },
  street: {
    strong: ["street interview", "street performer", "street performance", "busker", "busking", "street art", "street photography", "skate spot", "on the block", "the block", "city street", "downtown", "subway", "nyc subway", "public transit", "sidewalk", "street style", "neighborhood", "neighbourhood", "urban exploration", "urbex"],
    weak: ["street", "streets", "city", "block", "corner", "crowd", "public", "urban", "traffic"],
    tags: ["street", "streetphotography", "streetart", "busking", "urbex", "city", "nyc", "subway", "urban"],
  },
  asmr: {
    strong: ["asmr", "tingles", "whisper", "whispering", "tapping sounds", "mouth sounds", "relaxing sounds", "sleep sounds", "soap cutting", "kinetic sand", "slime", "crunchy", "white noise", "rain sounds", "brown noise"],
    weak: ["relaxing", "calming", "soothing", "tapping", "crunch", "sleep"],
    tags: ["asmr", "asmrsounds", "tingles", "relaxing", "satisfyingsounds", "slime"],
  },
  fitness: {
    strong: ["fitness", "workout", "work out", "gym", "gym day", "leg day", "weightlifting", "powerlifting", "bodybuilding", "deadlift", "squat", "bench press", "personal record", "new pr", "cardio", "running", "marathon", "5k", "10k", "yoga", "pilates", "calisthenics", "crossfit", "push-ups", "pushups", "pull-ups", "pullups", "hiit", "stretching", "mobility"],
    weak: ["reps", "sets", "training", "muscle", "strength", "exercise", "run", "lift", "lifting", "gains"],
    tags: ["fitness", "workout", "gym", "running", "yoga", "powerlifting", "bodybuilding", "calisthenics", "runner", "fitnessmotivation"],
  },
  memes: {
    strong: ["meme", "memes", "shitpost", "shitposting", "shitposter", "copypasta", "the format", "this format", "reaction video", "reaction gif", "nobody:", "no one:", "brainrot", "brain rot", "skibidi", "rizz", "ratio", "based", "cursed", "unhinged", "rickroll", "doge"],
    weak: ["mood", "relatable", "same", "literally me", "real", "vibe", "vibes"],
    tags: ["meme", "memes", "shitpost", "shitposting", "memesky", "dankmemes", "cursed", "brainrot"],
  },
  photo: {
    strong: ["photography", "photographer", "photo shoot", "photoshoot", "behind the shot", "behind the lens", "35mm", "film photography", "film camera", "darkroom", "lens", "lenses", "camera", "dslr", "mirrorless", "sony a7", "fujifilm", "canon", "nikon", "leica", "drone shot", "drone footage", "long exposure", "golden hour", "portrait", "timelapse", "time-lapse", "hyperlapse", "slow motion", "slow-mo"],
    weak: ["photo", "photos", "picture", "pictures", "shot", "shots", "frame", "still", "exposure", "aperture"],
    tags: ["photography", "photo", "photographer", "filmphotography", "35mm", "streetphotography", "portrait", "drone", "timelapse", "photosky", "landscapephotography"],
  },
  stories: {
    strong: ["storytime", "story time", "let me tell you", "true story", "my story", "personal story", "this happened", "so this happened", "vlog", "day in my life", "a day in the life", "talking head", "rant", "confession", "life update", "lesson i learned", "advice", "monologue", "spoken word", "poetry", "poem"],
    weak: ["story", "stories", "today i", "yesterday", "remember when", "thoughts", "talking", "honestly"],
    tags: ["storytime", "story", "vlog", "dayinmylife", "poetry", "spokenword", "writingcommunity", "writersky", "booksky"],
  },
};

/** Case-sensitive patterns that only make sense in their original case. */
const CASED: Partial<Record<BoardId, RegExp[]>> = {
  // "AI" as a word, or "A.I.", never "ai" inside another word.
  ai: [/(?<![\p{L}\p{N}])AI(?![\p{L}\p{N}])/u, /(?<![\p{L}\p{N}])A\.I\.?(?![\p{L}\p{N}])/u],
};

const BOUNDARY_START = "(?<![\\p{L}\\p{N}_])";
const BOUNDARY_END = "(?![\\p{L}\\p{N}_])";

function escape(term: string) {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** One regex per term. Single words also match their plain plural. */
function termPattern(term: string) {
  const body = escape(term.toLowerCase()).replace(/\s+/g, "[\\s\\-]+");
  const single = /^[a-z0-9']+$/.test(term) && !/s$/.test(term) && term.length > 2;
  return new RegExp(`${BOUNDARY_START}${body}${single ? "(?:s|es)?" : ""}${BOUNDARY_END}`, "u");
}

type Compiled = { id: BoardId; strong: RegExp[]; weak: RegExp[]; tags: Set<string>; cased: RegExp[] };

let compiled: Compiled[] | null = null;

function boards(): Compiled[] {
  if (compiled) return compiled;
  compiled = (Object.entries(DICTIONARIES) as [Exclude<BoardId, "cuts">, Dictionary][]).map(([id, dict]) => ({
    id,
    strong: dict.strong.map(termPattern),
    weak: (dict.weak ?? []).map(termPattern),
    tags: new Set((dict.tags ?? []).map(normalizeTag)),
    cased: CASED[id] ?? [],
  }));
  return compiled;
}

export function normalizeTag(tag: string) {
  return tag.replace(/^#/, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** Hashtags written in the text itself (`#gaming`). */
export function hashtagsIn(text: string) {
  const found: string[] = [];
  for (const match of text.matchAll(/(?:^|[^\p{L}\p{N}_&])#([\p{L}\p{N}_]{2,64})/gu)) {
    found.push(normalizeTag(match[1] ?? ""));
  }
  return found.filter(Boolean);
}

export type ClassifyInput = {
  text: string;
  /** Hashtags from the record (`tags`, facet tags), with or without `#`. */
  tags?: readonly string[];
  /** Video alt text. */
  alt?: string;
};

export function scoreBoards(input: ClassifyInput) {
  const raw = [input.text, input.alt ?? ""].join("\n");
  // Hashtags count as tags, not as plain words, so strip the # before word matching.
  const hay = raw.toLowerCase().replace(/#([\p{L}\p{N}_]+)/gu, " $1 ");
  const tags = new Set([...(input.tags ?? []).map(normalizeTag), ...hashtagsIn(raw)].filter(Boolean));
  const scores = new Map<BoardId, number>();
  for (const board of boards()) {
    let score = 0;
    for (const pattern of board.strong) if (pattern.test(hay)) score += 3;
    for (const pattern of board.weak) if (pattern.test(hay)) score += 1;
    for (const pattern of board.cased) if (pattern.test(raw)) score += 3;
    for (const tag of tags) if (board.tags.has(tag)) score += 4;
    if (score > 0) scores.set(board.id, score);
  }
  return scores;
}

/**
 * The best topic board for a video, or `hint` / Loopable Stuff when nothing
 * reaches the threshold. `hint` is the board a topic search was run for: the
 * search engine already matched the board's terms, so it's a real signal.
 */
export function classifyBoard(input: ClassifyInput, hint?: BoardId): BoardId {
  const scores = scoreBoards(input);
  let best: BoardId | null = null;
  let bestScore = 0;
  for (const [id, score] of scores) {
    const boosted = id === hint ? score + 2 : score;
    if (boosted > bestScore) {
      best = id;
      bestScore = boosted;
    }
  }
  if (best && bestScore >= THRESHOLD) return best;
  if (hint && hint !== FALLBACK_BOARD) return hint;
  return FALLBACK_BOARD;
}

/** Bluesky search queries that pull topic videos for each board. */
export const BOARD_QUERIES: Record<BoardId, string[]> = {
  gaming: ["gaming", "gameplay"],
  cuts: ["satisfying video", "oddly satisfying"],
  comedy: ["comedy", "funny video"],
  skits: ["skit", "sketch comedy"],
  music: ["music video", "guitar"],
  soundbytes: ["sound design", "sound effect"],
  movies: ["movie scene", "film"],
  tv: ["tv show", "episode"],
  night: ["night drive", "late night"],
  gear: ["tech", "gadget"],
  ai: ["ai video", "midjourney"],
  art: ["art process", "painting"],
  loops: ["seamless loop", "perfect loop"],
  field: ["storm chasing", "hiking"],
  sports: ["sports highlights", "basketball"],
  food: ["recipe", "cooking"],
  cars: ["cars", "drifting"],
  pets: ["dog video", "cat video"],
  fashion: ["outfit", "fashion"],
  dance: ["dance", "choreography"],
  horror: ["horror", "creepy"],
  anime: ["anime", "animation"],
  travel: ["travel", "road trip"],
  diy: ["diy", "woodworking"],
  science: ["science", "rocket launch"],
  nature: ["wildlife", "birds"],
  street: ["street interview", "busking"],
  asmr: ["asmr", "relaxing sounds"],
  fitness: ["workout", "gym"],
  memes: ["meme", "shitpost"],
  photo: ["photography", "timelapse"],
  stories: ["storytime", "vlog"],
};
