[out:json][timeout:35];
(
way["highway"~"^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|service|steps|footway|path|cycleway|track)$"](48.364,17.558,48.397,17.612);
way["waterway"~"^(river|stream|canal)$"](48.364,17.558,48.397,17.612);
way["railway"="rail"](48.364,17.558,48.397,17.612);
way["leisure"="park"](48.364,17.558,48.397,17.612);
way["landuse"~"^(recreation_ground|forest|meadow)$"](48.364,17.558,48.397,17.612);
way["natural"~"^(wood|water)$"](48.364,17.558,48.397,17.612);
);
out body;
>;
out body qt;
