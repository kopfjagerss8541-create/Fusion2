'use strict';
// Licensed photographic references; local previews are resized and re-encoded, not cropped.
const CA_PHOTOS = {
  "cumulus": {
    "f": "Cumulus Cloud.jpg",
    "author": "Hoodedwarbler12 (talk)",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Cumulus_Cloud.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulus_Cloud.jpg",
    "local": "cloudphotos/cumulus.webp",
    "caption": "Detached puffy cloud with a relatively flat base."
  },
  "cirrus": {
    "f": "Cirrus cloud.jpg",
    "author": "The High Fin Sperm Whale",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrus_cloud.jpg",
    "local": "cloudphotos/cirrus.webp",
    "caption": "High, feathered ice-cloud filaments spreading across a blue sky; other cloud patches may be present."
  },
  "stratus": {
    "f": "Stratus Cloud.jpg",
    "author": "Natasha2006",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Stratus_Cloud.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Stratus_Cloud.jpg",
    "local": "cloudphotos/stratus.webp",
    "caption": "A low, smooth, gray layer rather than distinct heaps."
  },
  "nimbostratus": {
    "f": "Nimbostratus clouds.jpg",
    "author": "YuRi YuZi",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Nimbostratus_clouds.jpg",
    "local": "cloudphotos/nimbostratus.webp",
    "caption": "Thick gray cloud cover with an indistinct precipitation-bearing base."
  },
  "altocumulus": {
    "f": "Altocumulus clouds.jpg",
    "author": "Atmospherica",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Altocumulus_clouds.jpg",
    "local": "cloudphotos/altocumulus.webp",
    "caption": "Rounded middle-level cloud elements with shaded bases."
  },
  "stratocumulus": {
    "f": "Stratocumulus Cloud 01.jpg",
    "author": "Indrajit Das",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Stratocumulus_Cloud_01.jpg",
    "local": "cloudphotos/stratocumulus.webp",
    "caption": "A low layer of broad, lumpy cloud elements."
  },
  "cirrocumulus": {
    "f": "Cirrocumulus clouds.JPG",
    "author": "The High Fin Sperm Whale",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrocumulus_clouds.JPG",
    "local": "cloudphotos/cirrocumulus.webp",
    "caption": "Look for small, closely spaced white cloudlets with little shading."
  },
  "fibratus": {
    "f": "Cirrus fibratus clouds by Vincenzo di giorgi 2015-12-13.jpg",
    "author": "Vincenzo di Giorgi vincenzodg",
    "license": "CC0 1.0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrus_fibratus_clouds_by_Vincenzo_di_giorgi_2015-12-13.jpg",
    "local": "cloudphotos/fibratus.webp",
    "caption": "Fine, predominantly straight or gently curved strands."
  },
  "cumulonimbus": {
    "f": "Cumulonimbus cloud - NOAA.jpg",
    "author": "NOAA",
    "license": "Public domain (U.S. government)",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Cumulonimbus_cloud_-_NOAA.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulonimbus_cloud_-_NOAA.jpg",
    "local": "cloudphotos/cumulonimbus.webp",
    "caption": "Massive thunderstorm with a broad, spreading anvil."
  },
  "altostratus": {
    "f": "Altostratus se.jpg",
    "author": "Kr-val",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Altostratus_se.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Altostratus_se.jpg",
    "local": "cloudphotos/altostratus.webp",
    "caption": "A broad, relatively uniform gray-blue middle-level cloud layer."
  },
  "cirrostratus": {
    "f": "Cirrostratus fibratus with 22 degrees halo.jpg",
    "author": "Eduardo Marquetti",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrostratus_fibratus_with_22_degrees_halo.jpg",
    "local": "cloudphotos/cirrostratus.webp",
    "caption": "A thin high veil and a halo around the Sun."
  },
  "uncinus": {
    "f": "Cloud formation (Cirrus uncinus).jpg",
    "author": "PictorialEvidence",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cloud_formation_(Cirrus_uncinus).jpg",
    "local": "cloudphotos/uncinus.webp",
    "caption": "Hooked or curved tips on thin cirrus filaments."
  },
  "volutus": {
    "f": "Morning glory clouds.jpg",
    "author": "Mick Petroff",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Morning_glory_clouds.jpg",
    "local": "cloudphotos/volutus.webp",
    "caption": "Long detached roll clouds in Australia's Morning Glory formation."
  },
  "fractus": {
    "f": "Cumulus fractus (Wangerooge).jpg",
    "author": "Rhetos",
    "license": "CC0 1.0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulus_fractus_(Wangerooge).jpg",
    "local": "cloudphotos/fractus.webp",
    "caption": "Ragged cloud elements with irregular, torn edges."
  },
  "mediocris": {
    "f": "Cumulus mediocris 21102021.jpg",
    "author": "Rollcloud",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulus_mediocris_21102021.jpg",
    "local": "cloudphotos/mediocris.webp",
    "caption": "Cumulus rising to moderate height above its base."
  },
  "floccus": {
    "f": "Cirrus floccus with virga 001.jpg",
    "author": "Rollcloud",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrus_floccus_with_virga_001.jpg",
    "local": "cloudphotos/floccus.webp",
    "caption": "Small tufted ice clouds with short virga trails."
  },
  "congestus": {
    "f": "Cumulus congestus cloud in sky.jpg",
    "author": "Piyushv99",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulus_congestus_cloud_in_sky.jpg",
    "local": "cloudphotos/congestus.webp",
    "caption": "Towering cauliflower-shaped cumulus with substantial vertical growth."
  },
  "nebulosus": {
    "f": "Distrail and contrail on cirrostratus nebulosus 01.jpg",
    "author": "Rollcloud",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Distrail_and_contrail_on_cirrostratus_nebulosus_01.jpg",
    "local": "cloudphotos/nebulosus.webp",
    "caption": "A diffuse, nearly featureless veil; separate aircraft trails also appear."
  },
  "spissatus": {
    "f": "Cirrus4 - NOAA.jpg",
    "author": "NOAA, Historic NWS Collection",
    "license": "Public domain (U.S. government)",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Cirrus4_-_NOAA.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrus4_-_NOAA.jpg",
    "local": "cloudphotos/spissatus.webp",
    "caption": "The denser, optically thicker cirrus in the center; thinner fibers below."
  },
  "calvus": {
    "f": "CumulonimbusCalvusCloud.jpg",
    "author": "AborontsOgley009293",
    "license": "CC0 1.0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/",
    "url": "https://commons.wikimedia.org/wiki/File:CumulonimbusCalvusCloud.jpg",
    "local": "cloudphotos/calvus.webp",
    "caption": "A developing storm tower with a smooth upper outline before a fibrous anvil."
  },
  "stratiformis": {
    "f": "Altocumulus stratiformis 01.jpg",
    "author": "NOAA",
    "license": "Public domain (U.S. government)",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Altocumulus_stratiformis_01.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Altocumulus_stratiformis_01.jpg",
    "local": "cloudphotos/stratiformis.webp",
    "caption": "A broad sheet composed of individual altocumulus elements."
  },
  "castellanus": {
    "f": "Altocumulus castellanus clouds 1.jpg",
    "author": "Couch-scratching-cats",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Altocumulus_castellanus_clouds_1.jpg",
    "local": "cloudphotos/castellanus.webp",
    "caption": "Small turret-like vertical projections on a common cloud base."
  },
  "lenticularis": {
    "f": "Lenticular clouds (Altocumulus lenticularis) (30368465690).jpg",
    "author": "Giuseppe Donatiello",
    "license": "CC0 1.0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Lenticular_clouds_(Altocumulus_lenticularis)_(30368465690).jpg",
    "local": "cloudphotos/lenticularis.webp",
    "caption": "Smooth lens-shaped clouds associated with atmospheric waves."
  },
  "humilis": {
    "f": "Cumulus humilis cloud 1.jpg",
    "author": "Rollcloud",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulus_humilis_cloud_1.jpg",
    "local": "cloudphotos/humilis.webp",
    "caption": "Flat, shallow cumulus heaps with limited vertical growth."
  },
  "capillatus": {
    "f": "Cumulonimbus capillatus incus anvil cloud.jpg",
    "author": "Couch-scratching-cats",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulonimbus_capillatus_incus_anvil_cloud.jpg",
    "local": "cloudphotos/capillatus.webp",
    "caption": "Fibrous, glaciated upper cloud structure with a spreading anvil."
  },
  "duplicatus": {
    "f": "Altocumulus stratiformis duplicatus.jpg",
    "author": "GerritR",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Altocumulus_stratiformis_duplicatus.jpg",
    "local": "cloudphotos/duplicatus.webp",
    "caption": "Two identifiable altocumulus layers above one another."
  },
  "intortus": {
    "f": "Cirrus intortus Queen Street Mall Brisbane P1320744.jpg",
    "author": "John Robert McPherson",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrus_intortus_Queen_Street_Mall_Brisbane_P1320744.jpg",
    "local": "cloudphotos/intortus.webp",
    "caption": "Irregular tangled or intertwined cirrus filaments."
  },
  "incus": {
    "f": "Cumulonimbus incus.jpg",
    "author": "Simon Eugster",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "http://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulonimbus_incus.jpg",
    "local": "cloudphotos/incus.webp",
    "caption": "The spreading anvil at the top of a mature thunderstorm."
  },
  "undulatus": {
    "f": "Altocumulus undulatus cloud.jpg",
    "author": "H. Floreen, NOAA / NWS",
    "license": "Public domain (U.S. government)",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Altocumulus_undulatus_cloud.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Altocumulus_undulatus_cloud.jpg",
    "local": "cloudphotos/undulatus.webp",
    "caption": "Wave-like rows of altocumulus, with repeated crests and gaps."
  },
  "lacunosus": {
    "f": "Iridescent Altocumulus lacunosus clouds over Heathrow.jpg",
    "author": "Mark Winterbourne",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Iridescent_Altocumulus_lacunosus_clouds_over_Heathrow.jpg",
    "local": "cloudphotos/lacunosus.webp",
    "caption": "Holes or gaps forming a cellular, netlike cloud pattern."
  },
  "vertebratus": {
    "f": "Vertebratus.Jpg",
    "author": "Laurent Julien",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Vertebratus.Jpg",
    "local": "cloudphotos/vertebratus.webp",
    "caption": "Cirrus filaments extending from a spine, like ribs."
  },
  "opacus": {
    "f": "Altostratus opacus (30092021).jpg",
    "author": "Rollcloud",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Altostratus_opacus_(30092021).jpg",
    "local": "cloudphotos/opacus.webp",
    "caption": "A cloud layer thick enough to obscure the Sun."
  },
  "perlucidus": {
    "f": "Altocumulus perlucidus 1.jpg",
    "author": "Couch-scratching-cats",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Altocumulus_perlucidus_1.jpg",
    "local": "cloudphotos/perlucidus.webp",
    "caption": "Small clear gaps between neighboring altocumulus elements."
  },
  "translucidus": {
    "f": "Altostratustransluciduspannus.jpg",
    "author": "Couch-scratching-cats",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Altostratustransluciduspannus.jpg",
    "local": "cloudphotos/translucidus.webp",
    "caption": "Sunlight is visible through parts of the cloud sheet."
  },
  "mamma": {
    "f": "Mammatus-clouds.jpg",
    "author": "Theov999",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Mammatus-clouds.jpg",
    "local": "cloudphotos/mamma.webp",
    "caption": "Rounded downward-hanging pouches from the underside of a cloud."
  },
  "radiatus": {
    "f": "Cirrus radiatus.jpg",
    "author": "not on your nelly",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrus_radiatus.jpg",
    "local": "cloudphotos/radiatus.webp",
    "caption": "Bands of cloud that appear to converge toward the horizon."
  },
  "murus": {
    "f": "Wall cloud cb 1.jpg",
    "author": "Couch-scratching-cats",
    "license": "CC BY 1.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/1.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Wall_cloud_cb_1.jpg",
    "local": "cloudphotos/murus.webp",
    "caption": "A localized lowered wall cloud below a thunderstorm base."
  },
  "praecipitatio": {
    "f": "Cumulonimbus cloud with visible precipitation shaft.jpg",
    "author": "OkEj1000",
    "license": "CC0 1.0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulonimbus_cloud_with_visible_precipitation_shaft.jpg",
    "local": "cloudphotos/praecipitatio.webp",
    "caption": "A distinct shaft of precipitation extending toward the surface."
  },
  "cauda": {
    "f": "Wallcloudwithtailcloud.jpg",
    "author": "NOAA / National Severe Storms Laboratory",
    "license": "Public domain (U.S. government)",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Wallcloudwithtailcloud.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Wallcloudwithtailcloud.jpg",
    "local": "cloudphotos/cauda.webp",
    "caption": "An elongated tail cloud connected to the wall cloud."
  },
  "pileus": {
    "f": "Cumulonimbus pileus cloud.jpg",
    "author": "Rollcloud",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulonimbus_pileus_cloud.jpg",
    "local": "cloudphotos/pileus.webp",
    "caption": "A thin, smooth cap over a rising convective tower."
  },
  "velum": {
    "f": "Cb velum near beach.jpg",
    "author": "Rollcloud",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cb_velum_near_beach.jpg",
    "local": "cloudphotos/velum.webp",
    "caption": "A thin veil-like cloud layer partly intersecting a rising cumulonimbus."
  },
  "tuba": {
    "f": "Funnel cloud.jpg",
    "author": "ItsDerriz",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Funnel_cloud.jpg",
    "local": "cloudphotos/tuba.webp",
    "caption": "A narrow funnel extending downward from the parent cloud; a still photo alone does not confirm rotation or surface contact."
  },
  "asperitas": {
    "f": "Asperitas cloud.jpg",
    "author": "Tornado Elliott",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Asperitas_cloud.jpg",
    "local": "cloudphotos/asperitas.webp",
    "caption": "Chaotic, rough, wave-like undulations on the underside of a cloud."
  },
  "cavum": {
    "f": "HolePunchCloud.jpg",
    "author": "H. Raab (User:Vesta)",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:HolePunchCloud.jpg",
    "local": "cloudphotos/cavum.webp",
    "caption": "A circular or elongated hole in a cloud layer with ice fallstreaks."
  },
  "pannus": {
    "f": "Cumulonimbus pannus updraft 1.jpg",
    "author": "Rollcloud",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cumulonimbus_pannus_updraft_1.jpg",
    "local": "cloudphotos/pannus.webp",
    "caption": "Ragged accessory clouds beneath a larger storm cloud."
  },
  "arcus": {
    "f": "Shelfcloud.jpg",
    "author": "NOAA / National Severe Storms Laboratory",
    "license": "Public domain (U.S. government)",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Shelfcloud.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Shelfcloud.jpg",
    "local": "cloudphotos/arcus.webp",
    "caption": "A low wedge-shaped shelf cloud extending along the storm's leading edge."
  },
  "fluctus": {
    "f": "Kelvin-Helmholtz clouds.jpg",
    "author": "Rick Duffy",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Kelvin-Helmholtz_clouds.jpg",
    "local": "cloudphotos/fluctus.webp",
    "caption": "Breaking wave shapes produced by strong shear between layers of air."
  },
  "virga": {
    "f": "Cb virga 1.JPG",
    "author": "Janne Naukkarinen",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "http://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cb_virga_1.JPG",
    "local": "cloudphotos/virga.webp",
    "caption": "Precipitation streaks extend below the cloud but dissipate before the surface."
  },
  "cataractagenitus": {
    "f": "Mist rises as the Niagara waterfall flows.jpg",
    "author": "Jordon Layne",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Mist_rises_as_the_Niagara_waterfall_flows.jpg",
    "local": "cloudphotos/cataractagenitus.webp",
    "caption": "Context photograph: spray and rising mist at Niagara Falls. See the WMO-confirmed cloud photograph below.",
    "external": {
      "url": "https://www.flickr.com/photos/worldmeteorologicalorganization/33818382201/in/album-72157679087892324",
      "image": "https://live.staticflickr.com/2939/33818382201_f4b1203d4f_z.jpg",
      "f": "Cataractagenitus",
      "author": "Yves Courtel / WMO International Cloud Atlas",
      "license": "CC BY-NC-ND 2.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-nc-nd/2.0/",
      "caption": "Official WMO cataractagenitus example at Niagara Falls."
    }
  },
  "flammagenitus": {
    "f": "Pyrocumulus Cloud Station Fire 08312009 Aerial View.jpg",
    "author": "Gayle Jones as Rdhettinger",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Pyrocumulus_Cloud_Station_Fire_08312009_Aerial_View.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Pyrocumulus_Cloud_Station_Fire_08312009_Aerial_View.jpg",
    "local": "cloudphotos/flammagenitus.webp",
    "caption": "A towering cloud generated above the 2009 Station Fire."
  },
  "homogenitus": {
    "f": "Cirrus homogenitus clouds1.jpg",
    "author": "Couch-scratching-cats",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrus_homogenitus_clouds1.jpg",
    "local": "cloudphotos/homogenitus.webp",
    "caption": "Human-generated cloud at right, with transformed aircraft-origin cloud at left."
  },
  "silvagenitus": {
    "f": "Silvagenitus Cloud over Catface Mountain.jpg",
    "author": "Billyshiverstick",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Silvagenitus_Cloud_over_Catface_Mountain.jpg",
    "local": "cloudphotos/silvagenitus.webp",
    "caption": "Cloud developing over a coastal mountain forest."
  },
  "noctilucent": {
    "f": "Noctilucent clouds (14275325547).jpg",
    "author": "Pavel Marianov from London, United Kingdom",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Noctilucent_clouds_(14275325547).jpg",
    "local": "cloudphotos/noctilucent.webp",
    "caption": "High, silvery blue clouds visible in twilight."
  },
  "contrail": {
    "f": "Airliner Contrail.jpg",
    "author": "Noah Wulf",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Airliner_Contrail.jpg",
    "local": "cloudphotos/contrail.webp",
    "caption": "Two bright condensation trails extending from the aircraft."
  },
  "mutatus": {
    "f": "Cloudy cool fall sky.jpg",
    "author": "Rollcloud",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cloudy_cool_fall_sky.jpg",
    "local": "cloudphotos/mutatus.webp",
    "caption": "A stratocumulus layer reported to have transformed from stratus; history is needed to confirm the origin."
  },
  "nitric-acid": {
    "f": "Polar Stratospheric Cloud type I above Cirrus.jpg",
    "author": "François Guerraz",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Polar_Stratospheric_Cloud_type_I_above_Cirrus.jpg",
    "local": "cloudphotos/nitric-acid.webp",
    "caption": "A type-I polar stratospheric cloud above cirrus. Chemical composition cannot be determined from a photograph alone."
  },
  "flumen": {
    "f": "Supercellule orageuse.jpg",
    "author": "Matthieu PRON",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Supercellule_orageuse.jpg",
    "local": "cloudphotos/flumen.webp",
    "caption": "Context photograph: supercell structure; flumen is not independently verified in this photograph. Use the official WMO flumen reference below.",
    "external": {
      "url": "https://www.flickr.com/photos/worldmeteorologicalorganization/33818381871/in/album-72157679087892324",
      "image": "https://live.staticflickr.com/3929/33818381871_53ecba6e3d_h.jpg",
      "f": "Flumen",
      "author": "Steve Willington / WMO International Cloud Atlas",
      "license": "CC BY-NC-ND 2.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-nc-nd/2.0/",
      "caption": "Official WMO flumen example: low cloud band feeding into a supercell updraft."
    }
  },
  "nacreous": {
    "f": "Nacreous clouds in Antarctica.jpg",
    "author": "Garrulus.glandarius.l",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Nacreous_clouds_in_Antarctica.jpg",
    "local": "cloudphotos/nacreous.webp",
    "caption": "Bright iridescent polar stratospheric cloud over Antarctica."
  },
  "homomutatus": {
    "f": "Sky full of cirrus or cirrostratus homomutatus.jpg",
    "author": "Couch-scratching-cats",
    "license": "CC0 1.0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Sky_full_of_cirrus_or_cirrostratus_homomutatus.jpg",
    "local": "cloudphotos/homomutatus.webp",
    "caption": "Spread and altered aircraft-origin high cloud; origin depends on observed history."
  },
  "genitus": {
    "f": "Cirrus spissatus mamma cumulonimbogentius.jpg",
    "author": "Daniele.Brundu",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cirrus_spissatus_mamma_cumulonimbogentius.jpg",
    "local": "cloudphotos/genitus.webp",
    "caption": "A cirrus cloud reported to have formed from a decaying cumulonimbus; the parent origin needs observation history."
  },
  "rotor": {
    "f": "Nuage de rotor.JPG",
    "author": "Malosse",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Nuage_de_rotor.JPG",
    "local": "cloudphotos/rotor.webp",
    "caption": "Roll-like cloud associated with turbulent mountain-wave circulation."
  },
  "upslope-fog": {
    "f": "Hill fog 1.jpg",
    "author": "Couch-scratching-cats",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Hill_fog_1.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Hill_fog_1.jpg",
    "local": "cloudphotos/upslope-fog.webp",
    "caption": "Cloud or fog along a slope where moist air rises and cools."
  },
  "steam-fog": {
    "f": "SeaSmoke.jpg",
    "author": "Kristopher Wilson / U.S. Navy",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:SeaSmoke.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:SeaSmoke.jpg",
    "local": "cloudphotos/steam-fog.webp",
    "caption": "Sea smoke over water as cold air mixes with warmer, moist air."
  },
  "precip-fog": {
    "f": "Frontal fog in Stockholm 2015 05.jpg",
    "author": "Frankie Fouganthin",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Frontal_fog_in_Stockholm_2015_05.jpg",
    "local": "cloudphotos/precip-fog.webp",
    "caption": "Frontal fog at Stockholm; precipitation-related origin requires weather context."
  },
  "foehn": {
    "f": "Wave cloud over Mt San Jacinto 04.04.2010.jpg",
    "author": "Raymond Shobe",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Wave_cloud_over_Mt_San_Jacinto_04.04.2010.jpg",
    "local": "cloudphotos/foehn.webp",
    "caption": "A cloud wall associated with flow over the mountain crest."
  },
  "banner": {
    "f": "Banner clouds.jpg",
    "author": "Zacharie Grossen",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Banner_clouds.jpg",
    "local": "cloudphotos/banner.webp",
    "caption": "A cloud streaming from the lee side of a mountain peak."
  },
  "advection-fog": {
    "f": "Advection fog on Qiantang River, 2024-06-30.jpg",
    "author": "自由雨日",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Advection_fog_on_Qiantang_River%2C_2024-06-30.jpg",
    "local": "cloudphotos/advection-fog.webp",
    "caption": "Fog over a river as moist air encounters a cooler surface."
  },
  "cap": {
    "f": "Cap cloud on Foinaven - geograph.org.uk - 2974254.jpg",
    "author": "Jim Barton",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Cap_cloud_on_Foinaven_-_geograph.org.uk_-_2974254.jpg",
    "local": "cloudphotos/cap.webp",
    "caption": "A cap of cloud over a mountain summit."
  },
  "ice-fog": {
    "f": "FairbanksIceFog.jpg",
    "author": "Joseph N. Hall",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "http://creativecommons.org/licenses/by-sa/3.0/",
    "url": "https://commons.wikimedia.org/wiki/File:FairbanksIceFog.jpg",
    "local": "cloudphotos/ice-fog.webp",
    "caption": "Ice fog in extremely cold conditions near Fairbanks, Alaska."
  },
  "overshooting": {
    "f": "Overshooting Top.jpg",
    "author": "NOAA / National Weather Service",
    "license": "Public domain (U.S. government)",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Overshooting_Top.jpg",
    "url": "https://commons.wikimedia.org/wiki/File:Overshooting_Top.jpg",
    "local": "cloudphotos/overshooting.webp",
    "caption": "A dome above the thunderstorm anvil from a powerful updraft."
  },
  "radiation-fog": {
    "f": "Radiation fog aubrey.JPG",
    "author": "Patparks",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Radiation_fog_aubrey.JPG",
    "url": "https://commons.wikimedia.org/wiki/File:Radiation_fog_aubrey.JPG",
    "local": "cloudphotos/radiation-fog.webp",
    "caption": "Early morning fog following cooling of the ground and near-surface air."
  },
  "fog": {
    "f": "Fog-PICT0027.jpg",
    "author": "Jose Huwaidi",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Fog-PICT0027.jpg",
    "local": "cloudphotos/fog.webp",
    "caption": "Low suspended cloud droplets obscuring terrain and reducing visibility."
  },
  "freezing-fog": {
    "f": "Freezing fog - geograph.org.uk - 116054.jpg",
    "author": "John Illingworth",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/",
    "url": "https://commons.wikimedia.org/wiki/File:Freezing_fog_-_geograph.org.uk_-_116054.jpg",
    "local": "cloudphotos/freezing-fog.webp",
    "caption": "Fog in freezing conditions; supercooled droplets may deposit rime."
  }
};
