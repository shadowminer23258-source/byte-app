import type { BoardId } from "./model";

/**
 * Byte Board categorization engine.
 *
 * Every term matches on strict word boundaries (Unicode-aware), so "ai" never
 * fires inside "said", "again", "wait" or "against", and "art" never fires
 * inside "start" or "party". Scoring per board:
 *
 *   hashtag / record tag hit   3
 *   multi-word phrase          2
 *   word                       1
 *   weak word (prefix "~")     0.5   — common words that only hint at a topic
 *   source hint                1.5   — the video came from this board's search
 *
 * Terms prefixed "=" are case-sensitive ("=AI" matches "AI", not "ai" the
 * Portuguese interjection). Single words also match their plural ("cat" → "cats").
 * The highest score wins (ties go to the hinted board, then board order); below
 * MIN_SCORE the video goes to "Loopable Stuff", which has no dictionary of its
 * own — it is strictly the fallback for clips that fit none of the other 31.
 */

export const FALLBACK_BOARD: BoardId = "cuts";
const MIN_SCORE = 1;
const HINT_WEIGHT = 1.5;

type Rule = {
  /** Words and phrases. "~word" = weak, "=Word" = case-sensitive. */
  terms: string[];
  /** Hashtags without "#", matched exactly against the post's tags. */
  tags: string[];
  /** Phrases that cancel a false hit (e.g. "state of the art" for Art). */
  not?: string[];
};

export const BOARD_RULES: Record<Exclude<BoardId, "cuts">, Rule> = {
  gaming: {
    terms: [
      "gaming", "gamer", "gameplay", "videogame", "video game", "playstation", "ps5", "ps4", "xbox", "nintendo",
      "nintendo switch", "switch 2", "steam deck", "speedrun", "speedrunning", "esports", "e-sports", "minecraft",
      "fortnite", "valorant", "league of legends", "zelda", "mario kart", "super mario", "pokemon", "pokémon",
      "elden ring", "call of duty", "roblox", "gta 6", "gta vi", "baldur's gate", "final fantasy", "dark souls",
      "apex legends", "overwatch", "counter-strike", "cs2", "indie game", "indie dev", "indiedev", "gamedev",
      "game dev", "boss fight", "multiplayer", "co-op", "playthrough", "let's play", "rpg", "jrpg", "mmo", "mmorpg",
      "hollow knight", "silksong", "stardew valley", "animal crossing", "splatoon", "smash bros", "metroid", "halo",
      "destiny 2", "genshin", "honkai", "palworld", "helldivers", "cyberpunk 2077", "skyrim", "the witcher",
      "retro gaming", "arcade game", "dlc", "twitch stream", "~twitch", "~controller", "~streamer", "~boss", "~level up",
      "~game", "~fps", "~doom", "~tetris", "~sonic",
    ],
    tags: [
      "gaming", "gamer", "gamedev", "indiedev", "indiegame", "indiegames", "videogames", "videogame", "ps5", "xbox",
      "nintendo", "nintendoswitch", "pcgaming", "retrogaming", "screenshotsaturday", "speedrun", "minecraft",
      "fortnite", "pokemon", "twitch", "esports", "gamingonbluesky", "steamdeck",
    ],
  },
  comedy: {
    terms: [
      "comedy", "comedian", "stand-up", "standup", "stand up comedy", "funny", "hilarious", "joke", "punchline",
      "open mic", "roast", "prank", "humor", "humour", "comedic", "crowd work", "~lol", "~lmao", "~lmfao", "~😂", "~🤣",
      "~dying", "~i'm dead",
    ],
    tags: ["comedy", "funny", "standup", "standupcomedy", "humor", "jokes", "prank", "comedian"],
  },
  skits: {
    terms: [
      "skit", "sketch comedy", "comedy sketch", "pov:", "pov", "improv", "parody", "reenactment", "character bit",
      "acting out", "that one friend", "when your mom", "when your dad", "types of people", "roleplay", "~sketch",
      "~acting", "~the way my",
    ],
    tags: ["skit", "skits", "sketch", "sketchcomedy", "pov", "comedyskit", "parody", "improv"],
  },
  music: {
    terms: [
      "music", "song", "singer", "singing", "new single", "album", "guitar", "guitarist", "bassist", "drums",
      "drummer", "piano", "pianist", "synth", "synthesizer", "rap", "rapper", "hip hop", "hip-hop", "hiphop", "jazz",
      "punk", "band", "concert", "gig", "live music", "lyrics", "cover song", "melody", "chorus", "dj set", "vinyl",
      "music video", "spotify", "bandcamp", "soundcloud", "orchestra", "violin", "cello", "saxophone", "trumpet",
      "jam session", "choir", "k-pop", "kpop", "edm", "techno", "house music", "songwriter", "musician", "~beat",
      "~track", "~ep", "~rock", "~metal", "~bass", "~cover", "~producer", "~jam", "~dj", "~lofi",
    ],
    tags: ["music", "musician", "newmusic", "song", "guitar", "piano", "singer", "hiphop", "jazz", "kpop", "livemusic", "synth", "musicsky"],
  },
  soundbytes: {
    terms: [
      "soundbyte", "sound bite", "soundbite", "sound effect", "sfx", "audio clip", "original audio", "this sound",
      "sound on", "turn your sound on", "volume up", "foley", "voice clip", "earworm", "mashup", "sound design",
      "field recording", "🔊", "🔈", "~remix", "~audio", "~sound",
    ],
    tags: ["soundbyte", "soundbytes", "sounddesign", "foley", "sfx", "soundeffect", "fieldrecording", "remix", "mashup"],
  },
  movies: {
    terms: [
      "movie", "cinema", "box office", "trailer", "official trailer", "teaser trailer", "director", "screenplay",
      "movie scene", "film scene", "favorite scene", "oscars", "oscar", "academy award", "a24", "marvel", "mcu",
      "star wars", "pixar", "letterboxd", "cinematography", "blockbuster", "sequel", "imax", "film festival", "cannes",
      "sundance", "spielberg", "nolan", "tarantino", "kubrick", "scorsese", "villeneuve", "oppenheimer", "avengers",
      "spider-man", "spiderman", "batman", "superman", "jurassic", "feature film", "short film", "filmmaker",
      "filmmaking", "~film", "~premiere", "~disney", "~scene",
    ],
    tags: ["movie", "movies", "film", "films", "cinema", "filmsky", "letterboxd", "trailer", "starwars", "marvel", "shortfilm", "filmmaking"],
  },
  tv: {
    terms: [
      "tv", "television", "tv show", "episode", "season finale", "season premiere", "sitcom", "netflix", "hbo",
      "hbo max", "hulu", "prime video", "apple tv", "disney+", "paramount+", "peacock", "bbc", "talk show", "snl",
      "saturday night live", "reality tv", "the office", "succession", "severance", "the bear", "stranger things",
      "house of the dragon", "the last of us", "doctor who", "bluey", "showrunner", "recap", "~series", "~binge",
      "~season",
    ],
    tags: ["tv", "television", "tvshow", "netflix", "hbo", "snl", "severance", "doctorwho", "realitytv"],
  },
  night: {
    terms: [
      "late night", "midnight", "3am", "2am", "4am", "after dark", "nightlife", "night drive", "night walk",
      "night sky", "city at night", "night shift", "moonlight", "nighttime", "night time", "insomnia", "can't sleep",
      "nocturnal", "neon lights", "full moon", "~night", "~moon", "~neon", "~stars",
    ],
    tags: ["night", "nightsky", "nightlife", "latenight", "midnight", "nightphotography", "fullmoon", "insomnia"],
  },
  gear: {
    terms: [
      "tech", "technology", "gadget", "smartphone", "iphone", "android", "macbook", "laptop", "pc build",
      "custom pc", "mechanical keyboard", "gpu", "cpu", "nvidia", "vision pro", "virtual reality", "3d printing",
      "3d printer", "raspberry pi", "arduino", "robot", "robotics", "drone", "coding", "programming", "developer",
      "software", "hardware", "linux", "open source", "github", "unboxing", "teardown", "electronics", "soldering",
      "tech review", "desk setup", "home lab", "homelab", "usb-c", "~keyboard", "~review", "~pixel", "~vr", "~apple",
      "~camera",
    ],
    tags: ["tech", "technology", "gadgets", "iphone", "android", "linux", "3dprinting", "raspberrypi", "arduino", "robotics", "coding", "programming", "opensource", "homelab", "techsky"],
  },
  ai: {
    terms: [
      "=AI", "=A.I.", "=GenAI", "artificial intelligence", "machine learning", "deep learning", "neural network",
      "neural net", "llm", "chatgpt", "gpt-4", "gpt-4o", "gpt-5", "openai", "anthropic", "midjourney",
      "stable diffusion", "dall-e", "dalle", "sora", "runway gen", "veo 3", "kling", "ai art", "ai generated",
      "ai-generated", "ai video", "text to video", "text-to-video", "deepfake", "chatbot", "diffusion model",
      "comfyui", "agi", "hugging face", "generative", "~gpt", "~copilot", "~prompt", "~claude", "~gemini", "~lora",
      "~grok", "~llama",
    ],
    tags: ["ai", "aiart", "generativeai", "genai", "midjourney", "stablediffusion", "aivideo", "machinelearning", "llm", "chatgpt", "openai", "aigenerated", "artificialintelligence"],
  },
  art: {
    terms: [
      "art", "artist", "artwork", "drawing", "digital art", "illustration", "illustrator", "painting", "painter",
      "sketchbook", "speedpaint", "speed paint", "watercolor", "watercolour", "oil painting", "acrylic", "gouache",
      "procreate", "clip studio", "fan art", "fanart", "character design", "concept art", "animator",
      "2d animation", "3d art", "sculpture", "sculpting", "ceramics", "pottery", "calligraphy", "pixel art",
      "commission", "inktober", "art process", "gallery", "museum", "~animation", "~paint", "~sketch", "~blender",
      "~clay", "~my oc", "~canvas",
    ],
    tags: ["art", "artist", "digitalart", "illustration", "painting", "drawing", "sketch", "fanart", "oc", "artistsonbluesky", "mastoart", "animation", "speedpaint", "procreate", "blender3d", "pixelart", "artsky", "pottery", "ceramics"],
    not: ["state of the art", "state-of-the-art", "martial art", "art of the deal"],
  },
  loops: {
    terms: [
      "perfect loop", "seamless loop", "looped", "looping", "loopable", "cinemagraph", "infinite loop", "on repeat",
      "oddly satisfying", "hypnotic", "mesmerizing", "mesmerising", "motion design", "motion graphics",
      "after effects", "3d loop", "~loop", "~gif", "~satisfying", "~endless",
    ],
    tags: ["loop", "loops", "perfectloop", "cinemagraph", "motiondesign", "motiongraphics", "satisfying", "oddlysatisfying", "gif", "seamlessloop"],
  },
  field: {
    terms: [
      "outdoors", "outdoor", "hiking", "hike", "trail", "camping", "backpacking", "national park", "mountain",
      "storm chasing", "storm chaser", "tornado", "lightning", "weather", "field trip", "fieldwork", "farm", "farming",
      "ranch", "tractor", "fishing", "kayak", "kayaking", "canoe", "rock climbing", "off grid", "off-grid",
      "bushcraft", "trail cam", "trailcam", "overlanding", "snowfall", "blizzard", "hailstorm", "~storm", "~camp",
      "~woods",
    ],
    tags: ["outdoors", "hiking", "camping", "weather", "stormchasing", "tornado", "farming", "fishing", "trailcam", "nationalpark", "wx"],
  },
  sports: {
    terms: [
      "sports", "sport", "football", "soccer", "nfl", "nba", "wnba", "mlb", "nhl", "mls", "premier league",
      "champions league", "world cup", "basketball", "baseball", "hockey", "tennis", "golf", "boxing", "ufc", "mma",
      "wrestling", "martial arts", "f1", "formula 1", "nascar", "rugby", "volleyball", "surfing", "snowboard",
      "snowboarding", "skiing", "olympics", "athlete", "touchdown", "home run", "dunk", "hat trick", "buzzer beater",
      "match point", "penalty kick", "free kick", "messi", "ronaldo", "lebron", "mahomes", "~goal", "~highlights",
      "~cricket", "~ski", "~match",
    ],
    tags: ["sports", "nfl", "nba", "wnba", "soccer", "football", "f1", "formula1", "ufc", "mlb", "nhl", "cfb", "tennis", "golf", "premierleague", "worldcup", "olympics"],
  },
  food: {
    terms: [
      "food", "foodie", "recipe", "cooking", "chef", "baking", "bread", "sourdough", "pizza", "pasta", "burger",
      "sushi", "ramen", "taco", "bbq", "barbecue", "grilling", "dessert", "cake", "cookie", "coffee", "latte",
      "espresso", "cocktail", "street food", "restaurant", "mukbang", "taste test", "delicious", "yummy",
      "meal prep", "breakfast", "lunch", "dinner", "brunch", "snack", "kitchen", "air fryer", "vegan", "noodle",
      "dumpling", "fried chicken", "steak", "curry", "boba", "~cook", "~bake", "~grill", "~tea", "~jam", "~salsa",
    ],
    tags: ["food", "foodie", "cooking", "recipe", "recipes", "baking", "foodporn", "sourdough", "coffee", "vegan", "foodsky"],
  },
  cars: {
    terms: [
      "car", "automotive", "car meet", "carmeet", "jdm", "supercar", "hypercar", "sports car", "porsche", "ferrari",
      "lamborghini", "mclaren", "bmw", "mercedes", "audi", "tesla", "toyota", "honda", "nissan", "subaru", "mazda",
      "mustang", "corvette", "camaro", "gt-r", "gtr", "drifting", "drag race", "drag racing", "v8", "v12", "turbo",
      "exhaust", "burnout", "motorcycle", "motorbike", "dirt bike", "dashcam", "dash cam", "test drive", "mechanic",
      "track day", "rally", "lowrider", "electric vehicle", "pickup truck", "~drift", "~engine", "~truck", "~auto",
      "~offroad",
    ],
    tags: ["cars", "car", "carsofbluesky", "jdm", "carporn", "motorcycle", "motorcycles", "carmeet", "porsche", "drift", "classiccars"],
  },
  pets: {
    terms: [
      "pet", "dog", "puppy", "pupper", "doggo", "cat", "kitten", "kitty", "hamster", "rabbit", "bunny", "parrot",
      "guinea pig", "ferret", "goldfish", "good boy", "corgi", "golden retriever", "husky", "pug", "shiba", "labrador",
      "german shepherd", "chihuahua", "dachshund", "tuxedo cat", "orange cat", "black cat", "my cat", "my dog",
      "meow", "woof", "purr", "zoomies", "rescue dog", "rescue cat", "~good girl", "~adopt",
    ],
    tags: ["catsofbluesky", "dogsofbluesky", "caturday", "cats", "cat", "dogs", "dog", "pets", "petsofbluesky", "rabbitsofbluesky", "puppy", "kitten", "dogsky", "catsky"],
  },
  fashion: {
    terms: [
      "fashion", "outfit", "ootd", "fit check", "street style", "streetwear", "runway", "fashion week", "modeling",
      "couture", "sneakers", "sneaker", "jordans", "thrift", "thrifting", "get ready with me", "grwm", "makeup",
      "makeup tutorial", "skincare", "hairstyle", "nail art", "drag queen", "lookbook", "haul", "try on", "try-on",
      "tailoring", "met gala", "~fit", "~style", "~model", "~vintage", "~nails", "~hair", "~designer", "~vogue",
      "~drag",
    ],
    tags: ["fashion", "ootd", "streetwear", "grwm", "makeup", "outfit", "style", "sneakers", "thrifting", "dragqueen", "skincare"],
  },
  dance: {
    terms: [
      "dance", "dancing", "dancer", "choreography", "choreo", "dance challenge", "dance cover", "dance trend",
      "ballet", "ballerina", "breakdance", "breakdancing", "bboy", "b-boy", "tango", "bachata", "line dance",
      "twerk", "kpop dance", "krump", "contemporary dance", "dance battle", "voguing", "~tap", "~salsa", "~breaking",
    ],
    tags: ["dance", "dancing", "dancer", "dancechallenge", "choreography", "kpopdance", "ballet", "breakdance"],
  },
  horror: {
    terms: [
      "horror", "scary", "creepy", "spooky", "haunted", "ghost", "paranormal", "jump scare", "jumpscare",
      "found footage", "analog horror", "creepypasta", "terrifying", "horror movie", "slasher", "zombie", "demon",
      "exorcism", "liminal space", "liminal", "backrooms", "cryptid", "skinwalker", "halloween", "spooky season",
      "ghost story", "haunted house", "~nightmare",
    ],
    tags: ["horror", "horrorfam", "spooky", "halloween", "paranormal", "analoghorror", "creepy", "horrormovies", "liminalspaces"],
  },
  anime: {
    terms: [
      "anime", "manga", "otaku", "one piece", "naruto", "dragon ball", "attack on titan", "demon slayer",
      "jujutsu kaisen", "jjk", "chainsaw man", "my hero academia", "studio ghibli", "ghibli", "miyazaki",
      "spy x family", "frieren", "dandadan", "solo leveling", "evangelion", "sailor moon", "isekai", "shonen",
      "shounen", "waifu", "vtuber", "cosplay", "cosplayer", "amv", "anime edit", "crunchyroll", "manhwa", "webtoon",
    ],
    tags: ["anime", "manga", "animeart", "cosplay", "vtuber", "amv", "ghibli", "onepiece", "animesky"],
  },
  travel: {
    terms: [
      "travel", "traveling", "travelling", "traveler", "road trip", "vacation", "airport", "airplane",
      "travel vlog", "tourist", "tourism", "solo travel", "wanderlust", "bucket list", "hidden gem", "itinerary",
      "hotel", "resort", "island", "abroad", "passport", "tokyo", "paris", "london", "new york", "nyc", "rome",
      "kyoto", "seoul", "bali", "iceland", "lisbon", "barcelona", "mexico city", "vanlife", "van life", "~trip",
      "~holiday", "~flight", "~plane", "~beach", "~japan", "~italy",
    ],
    tags: ["travel", "travelphotography", "wanderlust", "vanlife", "roadtrip", "traveltok", "japan", "tokyo"],
  },
  diy: {
    terms: [
      "diy", "do it yourself", "how to make", "i made", "made this", "handmade", "craft", "crafting", "woodworking",
      "woodwork", "carpentry", "woodturning", "wood turning", "lathe", "workshop", "home improvement", "renovation",
      "remodel", "upcycle", "upcycling", "restoration", "repair", "sewing", "knitting", "crochet", "embroidery",
      "quilting", "build log", "maker", "leathercraft", "resin art", "candle making", "welding", "life hack",
      "lifehack", "~restore", "~fixing", "~tutorial", "~hack", "~tool",
    ],
    tags: ["diy", "woodworking", "crochet", "knitting", "maker", "crafts", "handmade", "sewing", "upcycling", "embroidery", "restoration"],
  },
  science: {
    terms: [
      "science", "scientist", "physics", "chemistry", "biology", "experiment", "science experiment", "laboratory",
      "nasa", "spacex", "rocket", "rocket launch", "astronomy", "astrophysics", "telescope", "jwst", "james webb",
      "galaxy", "nebula", "planet", "mars", "solar eclipse", "eclipse", "microscope", "under the microscope", "dna",
      "periodic table", "engineering", "fluid dynamics", "non-newtonian", "chemical reaction", "earthquake",
      "geology", "fossil", "dinosaur", "paleontology", "mathematics", "~lab", "~space", "~launch", "~math",
      "~slow motion", "~slow mo",
    ],
    tags: ["science", "scicomm", "physics", "chemistry", "biology", "astronomy", "space", "nasa", "stem", "spacex", "geology", "paleontology", "sciencesky"],
  },
  nature: {
    terms: [
      "nature", "wildlife", "bird", "birding", "birdwatching", "bird feeder", "owl", "eagle", "hawk", "hummingbird",
      "whale", "dolphin", "shark", "octopus", "sea turtle", "ocean", "waves", "river", "waterfall", "lake",
      "sunset", "sunrise", "flower", "garden", "gardening", "plants", "moss", "mushroom", "fungi", "insect",
      "butterfly", "bee", "spider", "frog", "snake", "deer", "fox", "~bear", "wolf", "planet earth", "aurora",
      "northern lights", "volcano", "thunderstorm", "forest", "~sea", "~rain", "~tree", "~plant", "~wild", "~bug",
      "~animals",
    ],
    tags: ["nature", "wildlife", "birds", "birding", "gardening", "naturephotography", "mushrooms", "fungi", "plants", "ocean", "birdsofbluesky", "insects", "flowers", "wildlifephotography", "northernlights"],
  },
  street: {
    terms: [
      "street interview", "man on the street", "street performer", "busker", "busking", "skateboard",
      "skateboarding", "skater", "street art", "graffiti", "mural", "the block", "corner store", "bodega", "subway",
      "city life", "downtown", "parkour", "bmx", "~street", "~skate", "~hood", "~neighborhood", "~metro",
      "~freestyle",
    ],
    tags: ["street", "skateboarding", "skate", "graffiti", "streetart", "parkour", "bmx", "busking", "citylife", "subway"],
  },
  asmr: {
    terms: [
      "asmr", "tingles", "tingle", "whisper", "whispering", "soft spoken", "tapping", "scratching", "mouth sounds",
      "relaxing sounds", "sleep aid", "ear to ear", "binaural", "crinkle", "crinkling", "keyboard sounds",
      "satisfying sounds", "ambience", "rain sounds", "white noise", "~ambient", "~relaxing", "~calming", "~relax",
    ],
    tags: ["asmr", "asmrsounds", "tingles", "relaxing", "ambience", "whitenoise", "asmrcommunity"],
  },
  fitness: {
    terms: [
      "fitness", "workout", "work out", "gym", "gym rat", "lifting", "weightlifting", "powerlifting", "deadlift",
      "squat", "bench press", "personal record", "bodybuilding", "calisthenics", "pull ups", "pullups", "push ups",
      "pushups", "cardio", "running", "marathon", "half marathon", "5k", "10k", "yoga", "pilates", "crossfit",
      "hiit", "stretching", "leg day", "gains", "gymtok", "fitness journey", "personal trainer", "spin class",
      "bouldering", "~abs", "~protein", "~cycling", "~run", "~mobility",
    ],
    tags: ["fitness", "gym", "workout", "running", "yoga", "bodybuilding", "calisthenics", "gymtok", "powerlifting", "crossfit", "marathon", "runsky"],
  },
  memes: {
    terms: [
      "meme", "shitpost", "shitposting", "me when", "nobody:", "no one:", "be like", "relatable", "mfw", "tfw",
      "brainrot", "brain rot", "skibidi", "rizz", "gyatt", "it's giving", "core memory", "vibe check",
      "caught in 4k", "this you", "goblin mode", "~cursed", "~unhinged", "~based", "~ratio", "~sigma", "~slay",
      "~chaotic", "~viral", "~real",
    ],
    tags: ["meme", "memes", "shitpost", "dankmemes", "memesky", "brainrot"],
  },
  photo: {
    terms: [
      "photo", "photography", "photographer", "35mm", "film photography", "film camera", "analog photography",
      "lens", "aperture", "shutter speed", "long exposure", "golden hour", "street photography", "photo shoot",
      "photoshoot", "behind the shot", "fujifilm", "leica", "nikon", "canon", "sony a7", "lightroom",
      "color grading", "colour grading", "timelapse", "time-lapse", "hyperlapse", "drone shot", "astrophotography",
      "macro photography", "~portrait", "~macro", "~bts",
    ],
    tags: ["photography", "photo", "streetphotography", "filmphotography", "35mm", "analogphotography", "portrait", "landscapephotography", "astrophotography", "macrophotography", "photosky", "timelapse"],
  },
  stories: {
    terms: [
      "story", "storytime", "story time", "storytelling", "true story", "let me tell you", "so this happened",
      "i have to tell you", "talking head", "vlog", "vlogging", "day in my life", "day in the life", "life update",
      "confession", "true crime", "rant", "venting", "podcast", "monologue", "spoken word", "poetry", "poem",
      "booktok", "book review", "audiobook", "history lesson", "explainer", "~interview", "~advice", "~reading",
      "~🧵", "~fun fact",
    ],
    tags: ["storytime", "story", "vlog", "podcast", "booksky", "poetry", "writingcommunity", "dayinmylife", "truecrime", "booktok"],
  },
};

/**
 * Search queries per board for multi-source fetching (Bluesky post search).
 * The first query runs in the background sweep; opening a board runs all.
 */
export const BOARD_QUERIES: Record<BoardId, string[]> = {
  gaming: ["#gaming", "gameplay", "nintendo switch"],
  cuts: [],
  comedy: ["#comedy", "standup comedy", "funny video"],
  skits: ["skit", "#skit", "sketch comedy"],
  music: ["#music", "live music", "guitar cover"],
  soundbytes: ["sound on", "#sounddesign", "foley"],
  movies: ["trailer", "#movies", "film scene"],
  tv: ["episode", "#tv", "season finale"],
  night: ["late night", "night drive", "#nightsky"],
  gear: ["#tech", "3d printing", "unboxing"],
  ai: ["#aiart", "ai video", "midjourney"],
  art: ["#art", "speedpaint", "#digitalart"],
  loops: ["#perfectloop", "seamless loop", "oddly satisfying"],
  field: ["storm chasing", "hiking", "#outdoors"],
  sports: ["#sports", "highlights", "#nba"],
  food: ["recipe", "#food", "cooking"],
  cars: ["#cars", "car meet", "motorcycle"],
  pets: ["#catsofbluesky", "#dogsofbluesky", "puppy"],
  fashion: ["#fashion", "outfit", "#ootd"],
  dance: ["#dance", "choreography", "dance challenge"],
  horror: ["#horror", "creepy", "haunted"],
  anime: ["#anime", "cosplay", "manga"],
  travel: ["#travel", "road trip", "travel vlog"],
  diy: ["#diy", "woodworking", "#crochet"],
  science: ["#science", "experiment", "rocket launch"],
  nature: ["#wildlife", "#birds", "#nature"],
  street: ["skateboarding", "street interview", "#streetart"],
  asmr: ["#asmr", "asmr", "tingles"],
  fitness: ["#fitness", "workout", "#gym"],
  memes: ["#meme", "shitpost", "#memes"],
  photo: ["#photography", "timelapse", "#streetphotography"],
  stories: ["storytime", "#vlog", "podcast clip"],
};

type Compiled = {
  id: Exclude<BoardId, "cuts">;
  order: number;
  matchers: { re: RegExp; weight: number }[];
  not: RegExp[];
  tags: Set<string>;
};

const BOUND_L = "(?<![\\p{L}\\p{N}_])";
const BOUND_R = "(?![\\p{L}\\p{N}_])";

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function termPattern(term: string) {
  // Spaces and hyphens inside a phrase match any run of spaces or hyphens.
  const body = term
    .split(/[\s-]+/)
    .map(escape)
    .join("[\\s\\-]+");
  const plural = /^[\p{L}]+$/u.test(term) && term.length > 2 ? "s?" : "";
  return `${BOUND_L}${body}${plural}${BOUND_R}`;
}

const COMPILED: Compiled[] = Object.entries(BOARD_RULES).map(([id, rule], order) => {
  const matchers = rule.terms.map((raw) => {
    const weak = raw.startsWith("~");
    const exactCase = raw.startsWith("=");
    const term = raw.replace(/^[~=]/, "");
    const phrase = /[\s-]/.test(term.trim());
    const weight = weak ? 0.5 : phrase ? 2 : 1;
    return { re: new RegExp(termPattern(exactCase ? term : term.toLowerCase()), exactCase ? "u" : "iu"), weight };
  });
  const tags = new Set(rule.tags.map((tag) => tag.toLowerCase()));
  // A hashtag spelled like one of the board's (non-weak) terms counts as a tag too.
  for (const raw of rule.terms) {
    if (raw.startsWith("~")) continue;
    tags.add(raw.replace(/^=/, "").toLowerCase().replace(/[\s\-'.:+]/g, ""));
  }
  return {
    id: id as Exclude<BoardId, "cuts">,
    order,
    matchers,
    not: (rule.not ?? []).map((phrase) => new RegExp(termPattern(phrase), "giu")),
    tags,
  };
});

export type ClassifyInput = {
  text: string;
  /** Video alt text. */
  alt?: string;
  /** Hashtags from the record (`tags`, facets) — with or without "#". */
  tags?: readonly string[];
  /** The board whose search surfaced this video. */
  hint?: BoardId;
};

export function extractHashtags(text: string) {
  return [...text.matchAll(/(?:^|[^\p{L}\p{N}_&])#([\p{L}\p{N}_]{2,64})/gu)].map((match) => match[1].toLowerCase());
}

export function scoreBoards(input: ClassifyInput) {
  const text = [input.text, input.alt ?? ""].join("\n").normalize("NFKC").replace(/[‘’]/g, "'");
  const tags = new Set([...(input.tags ?? []).map((tag) => tag.replace(/^#/, "").toLowerCase()), ...extractHashtags(text)]);
  const scores = new Map<BoardId, number>();
  for (const board of COMPILED) {
    let hay = text;
    for (const re of board.not) hay = hay.replace(re, " ");
    let score = 0;
    for (const { re, weight } of board.matchers) if (re.test(hay)) score += weight;
    for (const tag of tags) if (board.tags.has(tag)) score += 3;
    if (input.hint === board.id) score += HINT_WEIGHT;
    if (score > 0) scores.set(board.id, score);
  }
  return scores;
}

export function classify(input: ClassifyInput): BoardId {
  const scores = scoreBoards(input);
  let best: { id: BoardId; score: number; hinted: number; order: number } | null = null;
  for (const board of COMPILED) {
    const score = scores.get(board.id) ?? 0;
    if (score < MIN_SCORE) continue;
    const candidate = { id: board.id, score, hinted: input.hint === board.id ? 1 : 0, order: board.order };
    if (
      !best ||
      candidate.score > best.score ||
      (candidate.score === best.score && candidate.hinted > best.hinted)
    ) {
      best = candidate;
    }
  }
  return best?.id ?? FALLBACK_BOARD;
}
