[out:json][timeout:28];
(
way["building"](48.3824,17.5872,48.3845,17.5908);
way["building"](48.3797,17.5959,48.3838,17.5985);
way["building"](48.3894,17.5711,48.3905,17.5729);
way["building"](48.3766,17.5857,48.3774,17.5866);
way["building"](48.3695,17.5834,48.3708,17.5867);
way["building"](48.4361,17.6092,48.4373,17.6105);
way["building"]["addr:street"~"Rázusova|Martina Rázusa"]["addr:streetnumber"="14"](48.56,17.78,48.61,17.86);
nwr["addr:street"~"Rázusova|Martina Rázusa"]["addr:housenumber"~"(^|/)14$"](48.56,17.78,48.61,17.86);
nwr["amenity"="university"](48.56,17.78,48.61,17.86);
way["amenity"="university"](48.43,17.6,48.45,17.62);
way["historic"~"^(monument|city_gate|citywalls)$"](48.371,17.575,48.385,17.605);
);
out geom;
