# Sources for the question banks

Every row in `src/banks/*.txt` ends with `# key` (or `# key:detail`). Each key is defined below,
in the section of its subject: what the reference is, where to find it and the date it was
checked. `pnpm --filter @usr-games/game-quiz banks` fails on a row whose key is not listed here.
The banks are written in our own words from these references; quotations come only from
public-domain editions.

## capitals-europe

- `wf` — CIA, _The World Factbook_, country pages, "Capital" field. https://www.cia.gov/the-world-factbook/ — checked 2026-12-05
- `m49` — United Nations Statistics Division, _Standard country or area codes for statistical use (M49)_, region membership. https://unstats.un.org/unsd/methodology/m49/ — checked 2026-12-05
- `iso` — ISO, _ISO 3166-1 alpha-2_ country codes. https://www.iso.org/obp/ui/#search — checked 2026-12-05

Notes: Region is UN M49 Europe (Northern, Southern, Western and Eastern Europe): 43 UN member states, the Holy See (flag va, sovereign but not a UN member), and six dependent territories or places with a capital or seat (Faroe Islands, Åland Islands, Guernsey, Jersey, Isle of Man, Gibraltar) plus Svalbard and Jan Mayen (seat at Longyearbyen, the administrative centre; not a capital, flag empty). Disputed and left out: Kosovo. Cyprus, Georgia, Türkiye, Armenia and Azerbaijan are M49 Western Asia and are in capitals-asia. Netherlands: Amsterdam is the constitutional capital and is shown first; The Hague (seat of government) is accepted. Ukraine: Kyiv shown, Kiev accepted. Switzerland: Bern (federal city; no formal capital designation in the Factbook). Montenegro: Podgorica; Cetinje is the historic royal capital and is not accepted. Russia is transcontinental and is in M49 Eastern Europe.

## capitals-africa

- `wf` — CIA, _The World Factbook_, country pages, "Capital" field. https://www.cia.gov/the-world-factbook/ — checked 2026-12-05
- `m49` — United Nations Statistics Division, _Standard country or area codes for statistical use (M49)_, region membership. https://unstats.un.org/unsd/methodology/m49/ — checked 2026-12-05
- `iso` — ISO, _ISO 3166-1 alpha-2_ country codes. https://www.iso.org/obp/ui/#search — checked 2026-12-05

Notes: Region is UN M49 Africa: all 54 UN member states, plus three dependent territories or places with a capital (Réunion, Mayotte, Saint Helena, Ascension and Tristan da Cunha). Excluded: Western Sahara (disputed). British Indian Ocean Territory has no capital and is left out. Judgement calls: Benin (Porto-Novo constitutional, Cotonou seat of government; Porto-Novo shown first). Côte d'Ivoire (Yamoussoukro official, Abidjan seat of government and largest city; Yamoussoukro shown first). Eswatini (Mbabane administrative, Lobamba royal and legislative; Mbabane shown first). South Africa (Pretoria executive, Cape Town legislative, Bloemfontein judicial; Pretoria shown first, the other two accepted). Tanzania (Dodoma official since 1996; Dar es Salaam, the former capital and largest city, is not accepted). Burundi (Gitega since 2019; Bujumbura not accepted). Equatorial Guinea: the Factbook names Malabo; Ciudad de la Paz is under construction and not accepted. Verified in this session by search of the archived Factbook entry and secondary sources. Cabo Verde and Eswatini country names use the UN spelling with the everyday alternative.

## capitals-asia

- `wf` — CIA, _The World Factbook_, country pages, "Capital" field. https://www.cia.gov/the-world-factbook/ — checked 2026-12-05
- `m49` — United Nations Statistics Division, _Standard country or area codes for statistical use (M49)_, region membership. https://unstats.un.org/unsd/methodology/m49/ — checked 2026-12-05
- `iso` — ISO, _ISO 3166-1 alpha-2_ country codes. https://www.iso.org/obp/ui/#search — checked 2026-12-05

Notes: Region is UN M49 Asia: Central, Eastern, South-eastern, Southern and Western Asia, all 47 UN member states. Cyprus, Georgia, Armenia, Azerbaijan and Türkiye are M49 Western Asia and are here. Excluded: Palestine and Taiwan (disputed or not fully recognised). Hong Kong and Macao are M49 Eastern Asia but are SARs of China, not dependent territories, and no Factbook capital field could be confirmed, so they are left out. Judgement calls: Indonesia (Jakarta is still the legal capital; the move to Nusantara awaits a presidential decree not yet issued, so Nusantara is not accepted; verified by search, late 2026). Malaysia (Kuala Lumpur official and royal, Putrajaya administrative; Kuala Lumpur shown first). Sri Lanka (Colombo executive and commercial, Sri Jayawardenepura Kotte legislative; Colombo shown first as the commonly cited answer). Myanmar (Naypyidaw; Yangon not accepted). Yemen (Sanaa; Aden as interim seat not accepted). Israel: Jerusalem as the Factbook names it; most states do not recognise it and the status is disputed. Kazakhstan: Astana (renamed back from Nur-Sultan in 2022). Viet Nam (spacing variant) is omitted because the matcher already ignores spacing.

## capitals-americas

- `wf` — CIA, _The World Factbook_, country pages, "Capital" field. https://www.cia.gov/the-world-factbook/ — checked 2026-12-05
- `m49` — United Nations Statistics Division, _Standard country or area codes for statistical use (M49)_, region membership. https://unstats.un.org/unsd/methodology/m49/ — checked 2026-12-05
- `iso` — ISO, _ISO 3166-1 alpha-2_ country codes. https://www.iso.org/obp/ui/#search — checked 2026-12-05

Notes: Region is UN M49 Americas: all 35 UN member states in Northern America, the Caribbean, Central and South America. Dependent territories with a capital or seat (flag empty): Anguilla, Aruba, Bermuda, Bonaire, Sint Eustatius, Saba, Cayman Islands, Curaçao, British Virgin Islands, Falkland Islands, French Guiana, Greenland, Guadeloupe, Martinique, Montserrat, Puerto Rico, Saint Barthélemy, Saint Martin, Sint Maarten, Saint Pierre and Miquelon, Turks and Caicos Islands, United States Virgin Islands. Judgement calls: Bolivia (La Paz seat of government shown first; Sucre constitutional capital accepted). Montserrat: Plymouth is the de jure capital and Brades the working seat (verified by search); Plymouth shown first. United States: Washington, D.C. is the federal capital; the District is not a state. Oranjestad is the capital of both Aruba and Sint Eustatius (two rows, one name, as the data says).

In every capitals section, `m49` vouches only for which region a place belongs to; the capital itself always rests on `wf` (or the government source named).

## capitals-oceania

- `wf` — CIA, _The World Factbook_, country pages, "Capital" field. https://www.cia.gov/the-world-factbook/ — checked 2026-12-05
- `m49` — United Nations Statistics Division, _Standard country or area codes for statistical use (M49)_, region membership. https://unstats.un.org/unsd/methodology/m49/ — checked 2026-12-05
- `iso` — ISO, _ISO 3166-1 alpha-2_ country codes. https://www.iso.org/obp/ui/#search — checked 2026-12-05
- `au-gov` — Australian Government and state and territory government sites (Sydney, Melbourne, Brisbane, Adelaide, Perth, Hobart, Darwin, Canberra). https://www.australia.gov.au/ — checked 2026-12-05

Notes: Region is UN M49 Oceania. Count: 14 UN member states, 12 dependent territories or associated states with a capital or seat (flag empty for these, and for the eight Australian states and territories), so 34 rows. Oceania may stay under 40 because M49 Oceania is small: Tokelau and Heard Island and McDonald Islands have no capital and are left out. Cook Islands and Niue are self-governing in free association with New Zealand and are not UN members (flag empty). Judgement calls: Nauru has no official capital; Yaren, the de facto seat of government, is accepted. Palau: Ngerulmud since 2006 (Koror not accepted). Kiribati: South Tarawa shown, Tarawa accepted. The eight Australian rows are in the Country column; their Capital is the state or territory capital.

## us-states

- `us-gov` — the official government websites of the 50 states, for each state capital (seat of state government). Cross-checked with Britannica, _United States: States_. https://www.britannica.com/place/United-States — checked 2026-12-05
- `usps` — United States Postal Service, _Publication 28: Postal Addressing Standards_, Appendix B, state abbreviations. https://pe.usps.com/text/pub28/welcome.htm — checked 2026-12-05

Notes: Exactly the 50 states; Washington, D.C. is not a state and is not included. Abbreviations are the USPS two-letter codes (`usps`); capitals are the seats of state government (`us-gov`, cross-checked with Britannica). Minnesota: Saint Paul is the official name and St Paul is accepted. Washington (state) is Olympia.

## elements

- `iupac` — IUPAC, _Periodic Table of the Elements_ (latest release, dated 4 May 2022), element names and symbols for elements 1 to 118. https://iupac.org/what-we-do/periodic-table-of-elements/ — checked 2026-12-05

Notes: All 118 rows from the IUPAC table. The page checked today confirmed the release date and the names of elements 113 to 118 through its links (nihonium, moscovium, tennessine, oganesson); the names of 114 and 116 (flerovium, livermorium) are the 2012 IUPAC names and were not re-read on the page. IUPAC spellings (aluminium, sulfur, caesium) come first; aluminum, sulphur and cesium are alternatives, and wolfram is accepted for tungsten. The page did not show these spellings, so they rest on IUPAC's naming recommendations rather than on the page checked today.

## number-sequences

- `oeis` — OEIS Foundation, _The On-Line Encyclopedia of Integer Sequences_, entries cited by A-number. https://oeis.org/ — checked 2026-12-05

Notes: terms were read from the OEIS data field for A000045, A000217, A001006, A007304, A016777 and A004767 (fetched this session); the other rows were recomputed from each stated definition and matched to their A-number, not individually fetched. Unnamed patterns have empty Name cells. A000215 (Fermat numbers) lists 4294967297 as the next term, which is composite; the row keeps it as an OEIS term.

## baby-animals

- `wan` — Wikipedia, _List of animal names_, the "young" terms for each animal. https://en.wikipedia.org/wiki/List_of_animal_names — checked 2026-12-05

Notes: 53 animals, each with the young term(s) the list gives; where it gives several (cat kitten/kit, dog puppy/pup/whelp, fox cub/kit/pup, horse foal/colt/filly, Tiger cub/whelp, and others) they are alternatives with the commonest first. Cow and bison point to "calf" (the list says "see Cattle"). Left out: ostrich and dragonfly (not in the list), pig "farrow" (a litter, not a young animal). Pheasant lists "chick" on the page; "poult" is added as an alternative from general dictionary usage and was not re-checked on a page. The bank prefers the common term, so `puppy` is shown for dog and `kitten` for cat. No rows disputed between sources.

## animal-pairs

- `wan` — Wikipedia, _List of animal names_, the male and female terms for each animal. https://en.wikipedia.org/wiki/List_of_animal_names — checked 2026-12-05
- `wde` — Wikipedia, _Deer_, the general and species terms for deer. https://en.wikipedia.org/wiki/Deer — checked 2026-12-05

Notes: 40 rows. Species-precise where terms differ: red deer stag (or hart) and hind; fallow and roe deer buck and doe (the Deer article gives the general terms). Left out where the list gives no male or female term for the animal: ostrich, yak, walrus, sea lion, reindeer, grey seal, water buffalo, red grouse, lion and tiger. Bear is "boar" and "she-bear" as the list gives them. Some alternatives were not on the checked pages and come from general dictionary usage, not re-checked: tup (ram), nanny (goat), tomcat (cat), drake (mallard), rooster (chicken), gobbler (turkey). Kangaroo male is "boomer" on the page; "buck" is an alternative. Cat female is "queen" as listed.

## flower-meanings

- `gw` — Kate Greenaway, _Language of Flowers_ (1884; illustrated, Routledge, colour printing by Edmund Evans), Project Gutenberg eBook #31591, public domain (US). https://www.gutenberg.org/ebooks/31591 — checked 2026-12-05

Notes: 77 rows, meanings quoted from the main flower list of the e-text, with the book's own punctuation removed. Where the list gives several meanings for one flower (hyacinth sport/game/play; amaryllis pride/timidity/splendid beauty; ivy fidelity/marriage), they are alternatives with the first as printed. Flower names are shortened where the list gives a variety (e.g. "Sunflower" for the tall sunflower, "Oak-leaved geranium", "Spring crocus", "White rose"); the variety's own meaning is used. Left out: entries whose meaning is about death or deceit (cypress, hemlock, passion flower), entries that are not flowers people know, and varieties whose name would confuse a player. Marigold (grief) is kept as a mild meaning. Two e-text entries have printing errors and were not used: "Jealously" (yellow rose) and "Persimon". Meanings that repeat across flowers were checked so that each meaning appears once where possible.

## collective-nouns

- `mac` — Macquarie Dictionary, _Collective nouns for animals_, the group terms listed for each animal. https://www.macquariedictionary.com.au/collective-nouns-for-animals/ — checked 2026-12-05

Notes: 59 rows, each taken from the dictionary list. Where the dictionary lists several terms, they are alternatives with the commonest first (e.g. geese gaggle/skein, whales pod/gam/herd). Left out: terms the list gives only for a single odd or obscure case, and any group term that repeats one already shown for an animal with no other reference. Labour is given with the labor spelling as an alternative. Only one reference was used, and it is a dictionary, not an encyclopaedia; the terms were not checked against a second source, so the lower-frequency ones (siege, dole, cete, sloth, muster, kindle) should be the first candidates to trim if the director wants a stricter list.

## greek-alphabet

- `unicode` — The Unicode Consortium, _The Unicode Standard_, Greek and Coptic block (U+0370–U+03FF), character names. https://www.unicode.org/charts/ — names and code points taken from the standard; not re-fetched in this run.
- `brit` — Encyclopaedia Britannica, "Greek alphabet" (classical letter table). https://www.britannica.com/topic/Greek-alphabet — checked 2026-12-05 (table letters Lambda, Mu, Nu, Xi and Upsilon confirmed in a search-snippet check).

Notes: 24 rows is the whole classical alphabet, so the subject is smaller than the usual 40 to 120. Letter is the lower-case form; sigma is σ (U+03C3), not the final form ς. Capitals are the upper-case glyphs. Alternatives (Lamda, My, Ny, Ksi, Ypsilon, Khi, Psy) are common English spellings of the names, not Greek forms; none is a case, accent or punctuation variant. Only the names were checked against the sources; the alternative spellings come from common English usage.

## latin-phrases

- `mw` — Merriam-Webster, _Dictionary_, entries for each phrase (English senses). https://www.merriam-webster.com/dictionary — not re-read entry by entry in this run; meanings are the standard senses.

Notes: 77 phrases, all in common English use. Only the visible first 100,000 characters of the Wikipedia "List of Latin phrases (full)" were read as a cross-check; they agreed on ad hoc, bona fide, alma mater, alter ego, ad infinitum, ad nauseam, ad libitum, a priori, a posteriori, ad valorem, ad astra and ad interim. The remaining meanings are standard senses that were not re-read in this run and should be checked against the Merriam-Webster entries before release. Left out on purpose: phrases that are mainly abbreviations of English text, legal terms with criminal connotations (mens rea), and phrases from other languages. Alternatives given are genuinely different forms (et alii / et al., id est / i.e., QED, NB, vs, AD, AM).

## morse

- `itu` — International Telecommunication Union, _International Morse code_, Recommendation ITU-R M.1677-1 (10/2009), Annex 1: §1.1.1 letters, §1.1.2 figures, §1.1.3 punctuation marks and miscellaneous signs. https://www.itu.int/rec/R-REC-M.1677-1-200910-I/en — checked 2026-12-05 (English PDF read directly).

Notes: letters, figures and the §1.1.3 punctuation and miscellaneous signs are all in the bank. Prosigns with no written character (Understood, Error, Wait, Invitation to transmit, End of work, Starting signal) are left out. The Character cell uses the printed glyph; the colon is escaped as `\:`. The ITU table labels the `-...-` code "Double hyphen" and the `=` glyph is used here for it, as the table's bracket shows. Codes for the multiplication sign (×, `-..-`) and the cross or addition sign (+) are included as printed. Some Character cells are a single punctuation mark, which normalises to nothing under the text comparison; check this against the validator when it is written.

## chinese-zodiac

- `hko` — Hong Kong Observatory, _Gregorian-Lunar Calendar Conversion Tables_ (1901–2100), sexagenary and 12-year cycle columns. https://www.hko.gov.hk/en/gts/time/conversion.htm — checked 2026-12-05
- `brit` — Encyclopaedia Britannica, "Chinese zodiac" and "Chinese New Year" entries: the twelve-animal order (Rat to Pig) and the change of animal at Chinese New Year (between 21 January and 20 February). https://www.britannica.com/topic/Chinese-zodiac — checked 2026-12-05 via search summaries; direct fetch returned HTTP 403, so the page text itself was not read

Notes: the animal of each Gregorian year is the animal of the zodiac year that begins at that year's Lunar New Year (late January or February). Births before the Lunar New Year belong to the previous year's animal; the bank labels whole Gregorian years, as briefed. The twelve-animal order follows the 12-year cycle (year minus 4, modulo 12, Rat = 0); 1948 is Rat and 2031 is Pig, checked against the table. Rows span 1948–2031 (84 rows). The encyclopaedia reference (`brit`) is cited on every row for the order of the animals and the Lunar New Year start; it was read through search summaries because the page returned HTTP 403 to direct fetch. Encyclopedia.com had no entry found. The Smithsonian lists Goat where Britannica and the bank say Sheep; the bank keeps Goat|Sheep|Ram.

## shakespeare

- `mit` — William Shakespeare, _The Complete Works of William Shakespeare_, MIT edition (public domain), full text of each play, line-numbered act.scene.line. http://shakespeare.mit.edu/ — checked 2026-12-05

Notes: 64 rows from 23 plays, each quoted exactly from the MIT full-text pages (`/<slug>/full.html`). The key detail is `<slug>-<act>.<scene>`, where the slug is MIT's own: `hamlet`, `macbeth`, `romeo_juliet`, `midsummer`, `tempest`, `julius_caesar`, `lear`, `twelfth_night`, `merchant`, `much_ado`, `measure`, `asyoulikeit`, `winters_tale`, `2henryiv`, `cymbeline`, `richardiii`, `richardii`, `3henryvi`, `2henryvi`, `1henryvi`, `lll`, `othello`, `taming_shrew`. Each row's _Next line_ is the verse line that follows it in the same MIT text, so the pair is always adjacent. MIT keeps its own capitalisation and punctuation, so a few next lines begin in lower case where Shakespeare's sentence runs on. Escaped colons in the bank are MIT's own colons. Rows were chosen only from speeches with no bawdy, gory or oath-laden content; the Henry V and Richard III war lines were left out on purpose.

## classic-poetry

- `gut` — Project Gutenberg e-texts, plain-text editions, each row's ebook number after the colon. Ebooks used: 12 _Through the Looking-Glass_ (Carroll); 13 _The Hunting of the Snark_ (Carroll); 136 _A Child's Garden of Verses_ (Stevenson); 151 _The Rime of the Ancient Mariner_ (Coleridge); 791 _The Princess_ (Tennyson); 1065 _The Raven_ (Poe); 1211 _Lyrical Selections of Robert Herrick_; 1279 _Poems and Songs of Robert Burns_; 1322 _Leaves of Grass_ (Whitman); 1365 _The Complete Poetical Works of Henry Wadsworth Longfellow_; 1934 _Songs of Innocence and of Experience_ (Blake); 2819 _Barrack-Room Ballads_ (Kipling); 3167 _Wessex Poems and Other Verses_ (Hardy); 5131 _Childe Harold's Pilgrimage_ (Byron); 5720 _A Shropshire Lad_ (Housman); 8209 _Poems 1817_ (Keats); 9622 _Lyrical Ballads_ (Wordsworth and Coleridge, 1798 text); 12242 _Poems by Emily Dickinson, Three Series, Complete_; 13647 _Nonsense Songs_ (Lear). https://www.gutenberg.org/ — checked 2026-12-05

Notes: 61 rows from 17 poets (Blake, Wordsworth, Keats, Coleridge, Byron, Tennyson, Whitman, Dickinson, Poe, Longfellow, Hardy, Housman, Kipling, Carroll, Lear, Stevenson, Herrick). Every poet died before 1956 and every poem was first published before 1931 (Hardy's _Wessex Poems_ 1898, Housman 1896, Dickinson's posthumous series 1890-91, Whitman's Leaves of Grass in the 1892 text, Burns from the 1790s). Frost, Eliot, Auden, Dylan Thomas and Owen's war poems were not used. Burns is in the bank with two rows that are pre-1931 poems by a poet who died in 1796.

Edition notes: the Gutenberg texts follow their own edition, not the first printing; where Gutenberg spells a word differently from a later printing (Keats's "traveled", Blake's "Tiger, tiger" in the Songs), the row keeps Gutenberg's spelling. Typographic curly quotes and dashes are set as straight ASCII quotes and `--`. Gutenberg's own small-capital first words (WE, IF) are set in normal case. Dickinson's untitled poems are titled by their first line, as usual. Shelley, Yeats, Christina Rossetti, Hopkins and Edward Thomas are not in the bank: the Gutenberg texts searched did not yield a clean verse pair, so they are absent, not disputed.

## famous-trains

- `nrm` — National Railway Museum (Science and Industry Museum), York, collection and Mallard, Flying Scotsman and Evening Star pages. https://www.nrm.org.uk/ — checked 2026-12-05
- `sci` — Science Museum Group collection: Puffing Billy, The Royal Scot in America (1933), City of Truro speed letter, Novelty, Sans Pareil, Royal George, Duchess of Hamilton (6229, 1938). https://collection.sciencemuseumgroup.org.uk/ — checked 2026-12-05
- `smith` — Smithsonian National Museum of American History, Stourbridge Lion record. https://www.si.edu/object/nmah_687356 — checked 2026-12-05
- `borail` — National Museum of Railroad History (Baltimore & Ohio), Tom Thumb. https://www.borail.org/collection/tom-thumb/ — checked 2026-12-05
- `brit` — Encyclopaedia Britannica, locomotive and railway entries (Stourbridge Lion, Best Friend of Charleston, Big Boy). https://www.britannica.com/ — checked 2026-12-05
- `guin` — Guinness World Records, fastest maglev train, fastest propeller-driven train, oldest steam locomotive in use, first steam locomotive to run on rails (Penydarren). https://www.guinnessworldrecords.com/ — checked 2026-12-05
- `nps` — US National Park Service, Golden Spike National Historic Site, _Everlasting Steam_ (Jupiter and No. 119). https://www.nps.gov/gosp/ — checked 2026-12-05
- `asme` — ASME, engineering landmarks: Tokaido Shinkansen (#211), Pioneer Zephyr (#58), Penn RR GG1 4800 (#83). https://www.asme.org/ — checked 2026-12-05
- `gg` — Grace's Guide to British Industrial History, LMS Turbomotive. https://www.gracesguide.co.uk/ — checked 2026-12-05
- `a1st` — A1 Steam Locomotive Trust, Tornado (60163). https://www.a1steam.com/tornado — checked 2026-12-05
- `slo` — Steamlocomotives.org, SR Leader class. https://www.steamlocomotives.org/ — checked 2026-12-05
- `mwales` — Amgueddfa Cymru – Museum Wales, online collection record "Trevithick's Penydarren locomotive". https://museum.wales/collections/online/ — checked 2026-12-05 (search summary)
- `bl` — British Library, blog post "Catch Me Who Can – Trevithick's steam locomotive demonstration of 1808". https://www.bl.uk/stories/blogs/posts/catch-me-who-can-trevithicks-steam-locomotive-demonstration-of-1808 — checked 2026-12-05 (search summary)
- `ht` — History Today, "Richard Trevithick's First Steam Carriage". https://www.historytoday.com/archive/richard-trevithicks-first-steam-carriage — checked 2026-12-05 (search summary)
- `dbm` — DB Museum, Nuremberg, vehicle pages "Fliegender Hamburger – VT 877" (page read) and "The Adler" (search summary). https://dbmuseum.de/en/nuremberg/vehicles/ — checked 2026-12-05
- `nmah` — Smithsonian National Museum of American History, object records for John Bull (nmah_841968) and the Pioneer Zephyr model (nmah_843674). https://www.si.edu/object/nmah_841968 — checked 2026-12-05 (search summary)
- `cog` — Mount Washington Cog Railway, "Old Peppersass" history page. https://www.thecog.com/old-peppersass — checked 2026-12-05 (search summary)
- `sng` — Sir Nigel Gresley Locomotive Trust and Preserved British Steam Locomotives, entries for 60007 (LNER 4498): build year and the 1959 speed record. https://sirnigelgresley.org.uk/ — checked 2026-12-05 (search summary)
- `wp` — Wikipedia, _British Rail Class 55_, the 1961 introduction and power output. https://en.wikipedia.org/wiki/British_Rail_Class_55 — checked 2026-12-05 (search summary; an encyclopaedic reference, replace with a stronger one if preferred)
- `wp-general` — Wikipedia, _The General (locomotive)_, build year, builder, the 1862 seizure and the Southern Museum display. https://en.wikipedia.org/wiki/The_General_(locomotive) — checked 2026-12-05 (article read; the museum's own site was not reachable from the build machine)
- `wp-texas` — Wikipedia, _The Texas (locomotive)_, build year, builder and the pursuit in the Great Locomotive Chase. https://en.wikipedia.org/wiki/The_Texas_(locomotive) — checked 2026-12-05 (article read; the Atlanta History Center page was not reachable)
- `wp-lion` — Wikipedia, _LMR 57 Lion_, build year, builder, the 1953 film and the Museum of Liverpool display. https://en.wikipedia.org/wiki/LMR_57_Lion — checked 2026-12-05 (article read; the Museum of Liverpool page was not reachable)
- `wp-invicta` — Wikipedia, _Invicta (locomotive)_, build year, builder, the preservation claim and the Whitstable Museum display. https://en.wikipedia.org/wiki/Invicta_(locomotive) — checked 2026-12-05 (article read)

Notes: 40 rows (20 original, 20 added), at the 40 minimum of the 40 to 45 briefed. TGV 4402 and Union Pacific 844 were left out as current brands; the maglev ML-500 (1979) and CC 7107 (1955) had no clean source; Big Boy 4014 would duplicate the Big Boy row; Coronation Scot was left out because no clean record of the engine's identity or location was found. The four rows added last (The General, Texas, Lion, Invicta) rest on Wikipedia articles read directly, because the museum sites were unreachable from the build machine; their doubts (The General's 1855 or 1856 build, Lion's identity, Invicta's preservation date) are flagged in the bank comments. Each added row is cited above; `mwales`, `bl`, `ht`, `dbm`, `nmah`, `cog`, `sng` and `wp` were checked by search summary, and `dbm` (Fliegender Hamburger) was also read on its page. Disputed rows (City of Truro 102 mph, Tornado 1960 or 1961, Stourbridge Lion 'first', Fairy Queen current status, Penydarren load and weight, Catch Me Who Can date and site, Puffing Devil passenger count, London Steam Carriage 'first', Sans Pareil failure, Duchess of Hamilton swap, Old Rivets year, Old Peppersass first trip) are flagged in the bank comments. Mallard, Evening Star, Rocket, Big Boy and Royal Scot's US tour were stated from the cited museums' known records and were not re-fetched.

## unix-commands

- `posix` — The Open Group, _The Open Group Base Specifications Issue 8_ (IEEE Std 1003.1-2024), Shell and Utilities, utility pages. https://pubs.opengroup.org/onlinepubs/9799919799/utilities/toc.html — checked 2026-12-05 for ls, rm and ed through the man7.org copy of the POSIX utility pages (the Issue 8 site was not reachable from the build machine); the other utility rows come from the standard's utility list and were not each re-read.
- `man7` — man-pages project, manual pages on man7.org: tac(1), shuf(1), watch(1), tar(1) (tar is not a POSIX Issue 8 utility; pax replaced it in the standard). https://www.man7.org/linux/man-pages/ — checked 2026-12-05.

Notes: 79 rows. About 60 base utilities, 6 rows with an option (ls -l, ls -a, rm -r, grep -v, sort -r, uniq -c) whose meaning is exact in the utility's OPTIONS section (checked for ls -l and rm -r), 3 non-POSIX commands cited to man7.org, and 10 `In ed:` rows for the line editor ed (p, n, a, i, c, d, s, g, m, u), each checked against the ed command summary. The ed `u` (undo) row rests on the man7.org copy, not on the Issue 8 page itself. Clues avoid the command names they describe. `time` is the POSIX utility, not the shell keyword. `at` and `crontab` are POSIX scheduling utilities.
