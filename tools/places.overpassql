[out:json][timeout:24];
(
nwr["name"~"Univerzita sv|Kreatívne centrum|[Ss]kladová|UCM|Jozefa Matúša|Sv. Cyrila|Fakulta (sociálnych|prírodných|masmediálnej|zdravotníckych)|SmartLab|Kino Oko",i](48.35,17.55,48.45,17.625);
nwr["name"~"^(Trnava|Autobusová stanica Trnava|Špačinská|Poliklinika|Zelený kríček|Trstínska.*Skladová|Špačince, ZŠ)$"]["public_transport"](48.35,17.555,48.45,17.625);
nwr["railway"="station"]["name"="Trnava"](48.35,17.555,48.395,17.615);
nwr["name"~"Univerzita sv|UCM|Fakulta zdravotníckych",i](48.55,17.79,48.62,17.86);
);
out tags center;
