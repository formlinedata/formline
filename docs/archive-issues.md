# Possible errors in the martj42 archives

Found by the Formline data check against the archives as of 6 Oct 2026 (men) and 13 Oct 2026 (women). Each section is written so it can be pasted into a GitHub issue on the relevant repository. Formline corrects these on its own side in the meantime (`CORRECTIONS` and `venueSide` in `index.html`).

## Men's archive (martj42/international_results)

### Home side flagged neutral when the venue is in its own country under a former name (46 rows)

The `country` column uses the period name (Soviet Union, United Arab Republic, Malaya, Irish Free State, Dahomey, Upper Volta) while `home_team` uses the current name, so the neutral flag seems to have been set by comparing the two. These were home matches.

| Date | Home | Score | Away | Tournament | Venue | neutral |
|---|---|---|---|---|---|---|
| 1934-02-25 | Republic of Ireland | 4–4 | Belgium | FIFA World Cup qualification | Dublin, Irish Free State | TRUE |
| 1937-11-07 | Republic of Ireland | 3–3 | Norway | FIFA World Cup qualification | Dublin, Irish Free State | TRUE |
| 1956-03-17 | Malaysia | 9–2 | Cambodia | AFC Asian Cup qualification | Kuala Lumpur, Malaya | TRUE |
| 1956-05-24 | Malaysia | 3–3 | Vietnam Republic | AFC Asian Cup qualification | Kuala Lumpur, Malaya | TRUE |
| 1957-06-23 | Russia | 3–0 | Poland | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1957-07-27 | Russia | 2–1 | Finland | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1958-09-02 | Malaysia | 0–0 | Singapore | Merdeka Tournament | Kuala Lumpur, Malaya | TRUE |
| 1958-12-28 | Egypt | 2–1 | Germany | Friendly | Cairo, United Arab Republic | TRUE |
| 1959-01-04 | Malaysia | 1–3 | Japan | Friendly | George Town, Malaya | TRUE |
| 1959-05-22 | Egypt | 4–0 | Ethiopia | African Cup of Nations | Cairo, United Arab Republic | TRUE |
| 1959-05-29 | Egypt | 2–1 | Sudan | African Cup of Nations | Cairo, United Arab Republic | TRUE |
| 1960-01-08 | Egypt | 0–1 | Yugoslavia | Friendly | Cairo, United Arab Republic | TRUE |
| 1960-04-29 | Egypt | 0–5 | Brazil | Friendly | Cairo, United Arab Republic | TRUE |
| 1960-05-01 | Egypt | 1–3 | Brazil | Friendly | Alexandria, United Arab Republic | TRUE |
| 1960-05-06 | Egypt | 0–3 | Brazil | Friendly | Cairo, United Arab Republic | TRUE |
| 1961-06-18 | Russia | 1–0 | Turkey | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1961-07-01 | Russia | 5–2 | Norway | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1965-05-23 | Russia | 3–1 | Greece | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1965-05-30 | Russia | 2–1 | Wales | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1965-06-27 | Russia | 6–0 | Denmark | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1967-01-17 | Egypt | 1–2 | German DR | Friendly | Cairo, United Arab Republic | TRUE |
| 1967-01-20 | Egypt | 0–3 | German DR | Friendly | Cairo, United Arab Republic | TRUE |
| 1967-01-24 | Egypt | 2–2 | German DR | Friendly | Alexandria, United Arab Republic | TRUE |
| 1969-10-15 | Russia | 3–0 | Turkey | FIFA World Cup qualification | Kyiv, Soviet Union | TRUE |
| 1969-10-22 | Russia | 2–0 | Northern Ireland | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1972-06-18 | Benin | 0–5 | Ghana | FIFA World Cup qualification | Cotonou, Dahomey | TRUE |
| 1973-05-13 | Russia | 1–0 | Republic of Ireland | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1973-05-26 | Russia | 2–0 | France | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1973-09-26 | Russia | 0–0 | Chile | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1976-03-13 | Burkina Faso | 1–1 | Mauritania | FIFA World Cup qualification | Ouagadougou, Upper Volta | TRUE |
| 1976-09-04 | Burkina Faso | 1–1 | Ivory Coast | FIFA World Cup qualification | Ouagadougou, Upper Volta | TRUE |
| 1977-04-24 | Russia | 2–0 | Greece | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1977-05-18 | Russia | 2–0 | Hungary | FIFA World Cup qualification | Tbilisi, Soviet Union | TRUE |
| 1980-10-15 | Russia | 5–0 | Iceland | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1981-09-23 | Russia | 4–0 | Turkey | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1981-10-28 | Russia | 2–0 | Czechoslovakia | FIFA World Cup qualification | Tbilisi, Soviet Union | TRUE |
| 1981-11-18 | Russia | 3–0 | Wales | FIFA World Cup qualification | Tbilisi, Soviet Union | TRUE |
| 1983-08-24 | Samoa | 1–2 | Wallis Islands and Futuna | South Pacific Games | Apia, Western Samoa | TRUE |
| 1985-05-02 | Russia | 4–0 | Switzerland | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1985-09-25 | Russia | 1–0 | Denmark | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1985-10-16 | Russia | 2–0 | Republic of Ireland | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1985-10-30 | Russia | 1–0 | Norway | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1988-10-19 | Russia | 2–0 | Austria | FIFA World Cup qualification | Kyiv, Soviet Union | TRUE |
| 1989-04-26 | Russia | 3–0 | German DR | FIFA World Cup qualification | Kyiv, Soviet Union | TRUE |
| 1989-05-31 | Russia | 1–1 | Iceland | FIFA World Cup qualification | Moscow, Soviet Union | TRUE |
| 1989-11-15 | Russia | 2–0 | Turkey | FIFA World Cup qualification | Simferopol, Soviet Union | TRUE |

### Wrong scores (found 13 November 2026 by setting the archive beside Wikipedia's results pages and World Football Elo Ratings)

Every row is a score on which the two other records agree against the archive; the recent ones were also confirmed from match reports. None is a result awarded afterwards (those are listed separately below). Formline corrects them on its own side (`CORRECTIONS` in `index.html`).

| Date | Home | Archive | Away | Tournament | Should be | Sources |
|---|---|---|---|---|---|---|
| 2026-06-06 | Bermuda | 3–0 | Cape Verde | Friendly | **0–3** | Bernews, 6 June 2026; both teams' Wikipedia pages |
| 2025-11-18 | Mali | 3–2 | Jordan | Friendly | **0–0** | ESPN and FotMob; both teams' Wikipedia pages |
| 2024-11-15 | Russia | 2–1 | Brunei | Friendly | **11–0** | both teams' Wikipedia pages |
| 2026-10-05 | Mauritius | 1–2 | Sri Lanka | Friendly | **2–3** | The Morning, 7 October 2026; Wikipedia and World Football Elo Ratings |
| 2026-06-06 | Jamaica | 0–1 | South Africa | Friendly | **1–1** | SuperSport, 7 June 2026; Wikipedia and World Football Elo Ratings |
| 2026-06-04 | Guatemala | 1–5 | Czech Republic | Friendly | **1–3** | ESPN; Wikipedia and World Football Elo Ratings |
| 2025-08-24 | Qatar | 2–2 | Lebanon | Friendly | **0–1** | ESPN; Wikipedia and World Football Elo Ratings |
| 2022-03-24 | Mauritius | 3–0 | São Tomé and Príncipe | African Cup of Nations qualification | **0–1** | CAF Appeal Board decision, reported by the BBC; Wikipedia and World Football Elo Ratings |
| 2019-03-04 | Barbados | 3–0 | Grenada | Friendly | **0–0** | Wikipedia and World Football Elo Ratings |
| 2017-12-12 | New Caledonia | 0–0 | Solomon Islands | Pacific Mini Games | **0–1** | both teams' Wikipedia pages; World Football Elo Ratings |
| 2016-06-05 | Central African Republic | 3–0 | Angola | African Cup of Nations qualification | **3–1** | Wikipedia and World Football Elo Ratings |
| 2012-09-25 | Taiwan | 1–0 | Macau | Philippine Peace Cup | **2–2** | both teams' Wikipedia pages; World Football Elo Ratings |
| 2011-03-26 | North Korea | 2–0 | Iraq | Friendly | **0–2** | both teams' Wikipedia pages; World Football Elo Ratings |
| 2009-03-14 | Nepal | 4–2 | Sri Lanka | Friendly | **0–0** | both teams' Wikipedia pages; World Football Elo Ratings |
| 2007-06-03 | Mozambique | 3–0 | Burkina Faso | African Cup of Nations qualification | **3–1** | Wikipedia and World Football Elo Ratings |
| 1997-04-04 | British Virgin Islands | 4–2 | Anguilla | CFU Caribbean Cup qualification | **4–1** | both teams' Wikipedia pages; World Football Elo Ratings |
| 1997-03-12 | Saudi Arabia | 3–1 | Indonesia | Friendly | **1–1** | both teams' Wikipedia pages; World Football Elo Ratings |
| 1997-03-09 | Saudi Arabia | 2–0 | Indonesia | Friendly | **4–0** | both teams' Wikipedia pages; World Football Elo Ratings |
| 1996-04-28 | Turkmenistan | 0–1 | Iran | Friendly | **1–0** | both teams' Wikipedia pages; World Football Elo Ratings |
| 1996-03-02 | Malaysia | 1–1 | Indonesia | AFC Asian Cup qualification | **0–0** | both teams' Wikipedia pages; World Football Elo Ratings |
| 1993-04-10 | Ghana | 0–0 | Liberia | African Cup of Nations qualification | **1–0** | Wikipedia and World Football Elo Ratings |
| 1993-02-10 | Mexico | 0–2 | Romania | Friendly | **2–0** | Wikipedia and World Football Elo Ratings |
| 1991-09-20 | New Caledonia | 3–1 | Vanuatu | South Pacific Games | **3–0** | both teams' Wikipedia pages; World Football Elo Ratings |
| 1990-08-29 | Seychelles | 3–1 | Comoros | Indian Ocean Island Games | **2–1** | Wikipedia and World Football Elo Ratings |
| 1988-11-10 | Kenya | 2–0 | Tanzania | CECAFA Cup | **0–0** | Wikipedia and World Football Elo Ratings |
| 1988-04-21 | El Salvador | 1–0 | Guatemala | Friendly | **1–1** | Wikipedia and World Football Elo Ratings |
| 1988-02-16 | China | 1–1 | India | AFC Asian Cup qualification | **1–0** | both teams' Wikipedia pages; World Football Elo Ratings |
| 1985-04-21 | Bolivia | 4–0 | Venezuela | Friendly | **4–1** | Wikipedia and World Football Elo Ratings |
| 1985-04-17 | Colombia | 2–0 | Paraguay | Friendly | **1–0** | Wikipedia and World Football Elo Ratings |
| 1981-08-02 | Suriname | 1–1 | Trinidad and Tobago | CFU Caribbean Cup qualification | **0–0** | Wikipedia and World Football Elo Ratings |
| 1974-01-25 | Panama | 1–0 | El Salvador | Friendly | **1–1** | Wikipedia and World Football Elo Ratings |
| 1973-06-14 | Mauritius | 1–1 | Tanzania | African Cup of Nations qualification | **0–0** | Wikipedia and World Football Elo Ratings |
| 1970-11-20 | Indonesia | 1–3 | Malaysia | King's Cup | **0–3** | Wikipedia and World Football Elo Ratings |
| 1970-11-15 | Indonesia | 4–1 | Cambodia | King's Cup | **4–2** | Wikipedia and World Football Elo Ratings |
| 1969-08-20 | Vanuatu | 7–2 | Solomon Islands | South Pacific Games | **2–7** | both teams' Wikipedia pages; World Football Elo Ratings |
| 1969-03-22 | Morocco | 2–0 | Algeria | African Cup of Nations qualification | **1–0** | Wikipedia and World Football Elo Ratings |
| 1968-11-26 | Indonesia | 7–0 | Singapore | King's Cup | **7–1** | Wikipedia and World Football Elo Ratings |
| 1961-12-27 | Ivory Coast | 1–0 | Central African Republic | African Friendship Games | **11–0** | both teams' Wikipedia pages; World Football Elo Ratings |
| 1961-10-28 | Myanmar | 3–0 | South Korea | Friendly | **1–3** | Wikipedia and World Football Elo Ratings |
| 1957-09-07 | Malaysia | 4–2 | Indonesia | Merdeka Tournament | **2–4** | Wikipedia and World Football Elo Ratings |
| 1949-01-25 | Macau | 1–5 | South Korea | Friendly | **0–3** | Wikipedia and World Football Elo Ratings |

### Dates that look wrong (29 rows; updated 15 November 2026)

Each was settled with two other records: World Football Elo Ratings and Wikipedia (API-Football for the match of 2025), and RSSSF for the matches of 1931, 1944, 1955, 1993 and 1994. Five have a wrong score as well.

| Archive date | Home | Archive score | Away | Date in the other records | Score there |
|---|---|---|---|---|---|
| 2025-03-09 | Saint Vincent and the Grenadines | 1–1 | Grenada | **2025-03-06** | same |
| 2024-05-21 | Basque Country | 1–1 | Uruguay | **2024-03-23** | same |
| 2023-09-04 | Mozambique | 3–2 | Benin | **2023-09-09** | same |
| 2019-08-30 | Belize | 1–0 | Saint Vincent and the Grenadines | **2019-09-01** | same |
| 2019-08-28 | Belize | 1–1 | Saint Vincent and the Grenadines | **2019-08-30** | same |
| 1994-09-14 | India | 0–1 | Yemen | **1994-09-23** | **0–2** |
| 1993-04-05 | Antigua and Barbuda | 0–2 | Sint Maarten | **1993-04-02** | **0–1** |
| 1991-06-22 | Philippines | 2–1 | Brunei | **1991-05-06** | same |
| 1979-04-25 | São Tomé and Príncipe | 1–2 | Angola | **1979-07-12** | same |
| 1977-02-27 | Botswana | 0–2 | China | **1977-07-27** | same |
| 1973-04-17 | Kuwait | 4–1 | Qatar | **1973-01-05** | same |
| 1971-10-27 | Mali | 3–1 | Guinea | **1971-06-27** | same |
| 1971-10-27 | Egypt | 3–2 | Morocco | **1971-04-16** | same |
| 1971-10-27 | DR Congo | 3–0 | Zambia | **1971-06-20** | same |
| 1971-10-13 | Zambia | 2–1 | DR Congo | **1971-06-06** | same |
| 1971-10-13 | Guinea | 0–0 | Mali | **1971-06-13** | same |
| 1969-08-10 | Guinea | 4–0 | Togo | **1969-04-13** | same |
| 1960-11-06 | Mexico | 3–0 | United States | **1960-11-13** | same |
| 1960-11-03 | United States | 3–3 | Mexico | **1960-11-06** | same |
| 1955-12-25 | Myanmar | 3–1 | Sri Lanka | **1955-12-23** | same |
| 1955-12-22 | Myanmar | 1–2 | India | **1955-12-20** | **2–5** |
| 1944-10-14 | Barbados | 1–4 | Trinidad and Tobago | **1944-05-10** | same |
| 1944-10-08 | Barbados | 1–1 | Trinidad and Tobago | **1944-05-08** | same |
| 1944-10-04 | Barbados | 1–1 | Trinidad and Tobago | **1944-05-04** | same |
| 1931-03-14 | Guyana | 7–0 | Barbados | **1931-03-20** | same |
| 1931-03-10 | Guyana | 9–0 | Barbados | **1931-03-13** | same |
| 1931-03-08 | Guyana | 0–2 | Trinidad and Tobago | **1931-03-18** | **2–0** |
| 1931-03-06 | Barbados | 1–5 | Trinidad and Tobago | **1931-03-16** | same |
| 1931-03-05 | Guyana | 2–1 | Trinidad and Tobago | **1931-03-11** | **1–1** |

Notes:

- 1931, Martinez Shield in Georgetown: RSSSF's page for the tournament and Elo agree on all six matches.
- 1944, Barbados v Trinidad and Tobago: the archive has these three in October, on days when it also has Trinidad at home to Barbados. Elo and both teams' Wikipedia pages have them on 4, 8 and 10 May.
- 1955, Colombo Cup in Dhaka: RSSSF and Elo have India 5–2 Burma on 20 December. India 2–1 Pakistan (24 December) is missing from the archive.
- 1971: five 1972 Africa Cup of Nations qualifiers are filed in October 1971 and were played between April and June.
- 1994, Qatar Independence Cup: Yemen 2–0 India was the third-place match on 23 September (RSSSF's tournament page, Elo, 11v11). RSSSF's older yearly file agrees with the archive, so RSSSF is split.
- Still open: 1915-05-18 China 0–0 Philippines and 1915-05-19 China 1–0 Philippines (Far Eastern Championship Games), where Elo has three matches: 17 May 1–0, 18 May 0–0, 20 May 1–1.
- July 1938, Trinidad and Tobago v Suriname (three rows): doubtful. Looked at again on 1 December: Wikipedia's Trinidad and Tobago results, from RSSSF's Trinidad list, have the April 1938 tournament in Paramaribo (Suriname 0–1 Trinidad on 3 April, 3–0 on 4 April, 1–0 on 8 April) and only one July match, Trinidad 1–2 Suriname on 16 July in Trinidad, which matches the archive's first row; the archive's 18 and 20 July rows in Paramaribo look like the 4 and 3 April matches on wrong days, but only RSSSF's list (and the page copied from it) has those days, so they stay as they are for now. RSSSF shows Suriname's opponents on that tour were a Port of Spain XI and a Georgetown club, and that the April 1938 matches in Georgetown that Elo lists were against the N.G.V.B., a rival federation's team and not Suriname's national side.

### Matches the archive does not hold (updated 14 November 2026)

World Football Elo Ratings lists about 4,650 men's matches that are not in the archive. **2,256 of them have been confirmed in a second record**, and 30 more matches came from API-Football with a second record (World Football Elo Ratings or Wikipedia), (a Wikipedia page of one or both teams, or the competition's own page; a few from RSSSF or a federation's report) and are listed, in the archive's own columns plus a source for each, in [`build/store/manual-men.csv`](../build/store/manual-men.csv) in this repository (2,620 rows; 115 matches of Africa were added on 26 November 2026, 63 matches of Ghana, Cameroon, Gabon, Chad, the Central African Republic and DR Congo on 25 November 2026 and 138 matches of Kenya, Uganda, Tanzania, Ethiopia, Zambia, Malawi, Mozambique, Eswatini, Lesotho and Congo on 22 November 2026 in the country-by-country check set out under "Older matches, country by country" below; thirteen were added the same day when the big rival pairs were checked against outside lists, and are set out under "Rival pairs checked against outside lists" below; one is Argentina v Uruguay of 28 September 1924, abandoned within minutes at 0–0 and played again on 2 October, which RSSSF counts as official match 81 of the series; four are the Argentina v Brazil matches of the Superclásico de las Américas of 2011 and 2012 (14 and 28 September 2011, 19 September and 21 November 2012), official matches 897, 898, 909 and 913 in RSSSF's Argentina archive, which the archive lacks though it has the later editions; one is Brazil v Argentina of 5 September 2021, suspended after five minutes and never replayed; two of them are Kuwait's 2018 World Cup qualifiers of 24 and 29 March 2016, awarded 3–0 against it without being played, which the archive lacks though it has the Myanmar v Kuwait one of 17 November 2015). 404 were played since November 2014. They are free to take.

Whole events among the recent ones:

- COSAFA Cup 2024 (26 June to 7 July) and 2025 (4 to 15 June): the archive's COSAFA Cup stops in 2023.
- CECAFA Cup 2019 (7 to 19 December): nine matches.
- EAFF E-1 Championship finals, July 2025 (six matches, including South Korea 0–1 Japan).
- CAFA Nations Cup, 29 August to 8 September 2025 (14 matches).
- AFC Asian Cup qualifiers of 31 March 2026 (12 matches, such as Vietnam 3–1 Malaysia and India 2–1 Hong Kong).
- UEFA Nations League play-outs, 26 and 31 March 2026 (Gibraltar v Latvia, Malta v Luxembourg, both legs).
- Copa Centroamericana 2017: Panama 2–1 Nicaragua and Panama 1–0 El Salvador. The 2017 Gold Cup play-off, Haiti 3–1 Nicaragua and Nicaragua 3–0 Haiti.
- Four-nations tournaments in Malawi and Madagascar, March 2024.

Single matches: Guyana 1–3 Haiti (2019-06-11, a friendly in Alajuela, Costa Rica, before the Gold Cup), Russia 4–0 Serbia (2024-03-21), Mali 2–0 Nigeria (2024-03-26), Egypt 2–1 Nigeria (2025-12-16), Kenya 4–0 Lesotho (2026-06-07), Yemen 2–1 Kuwait (2026-09-18), Japan 3–1 Uruguay (2026-09-24, confirmed from the Japan FA's own report), US Virgin Islands 3–2 Bahamas (2026-10-04, CONCACAF Nations League C).

Older ones (1,882 before November 2014, back to Ireland 4–3 Wales in 1893) include the Olympic Games after 1928, Olympic qualifiers and the Pan Arab Games, which the archive may leave out on purpose; matches against amateur or B sides are not in the list.

Played and later struck from the tables, which the archive leaves out though the matches took place: Nigeria 2–0 Chad (2015-06-13), Chad 1–5 Egypt (2015-09-06) and Chad 0–1 Tanzania (2016-03-23), annulled when Chad withdrew; Sierra Leone 2–1 Kenya (2017-06-10) and Ethiopia 1–0 Sierra Leone (2018-09-09), annulled when Sierra Leone were disqualified.

Abandoned matches that are not in the archive at all, though others like them are (Serbia v Albania 2014, Romania v Kosovo 2024): Montenegro v Russia (2015-03-27, abandoned at 0–0, awarded 0–3), French Guiana v Bermuda (2016-06-01, abandoned with Bermuda leading 1–0, replayed on 19 June), Saudi Arabia v United Arab Emirates (2025-12-18, Arab Cup third-place match, abandoned at half-time at 0–0), Fiji v Solomon Islands (2025-11-22, MSG Prime Minister's Cup third-place match in Port Moresby, abandoned at half-time at 1–1 in heavy rain; the archive holds the rest of that tournament). Also missing: Kyrgyzstan 1–0 Afghanistan (2023-06-10, CAFA Nations Cup, later recorded as 3–0).

### Awarded results (same check)

In about 35 competitive matches the archive holds a 3–0 that was awarded afterwards, where the other two records hold the score on the pitch (for example South Africa 2–0 Lesotho on 21 March 2025, awarded 0–3; the six Timor-Leste qualifiers of 2015). One runs the other way: Romania v Kosovo on 15 November 2024 is in the archive as 0–0, the score when it was abandoned, though it was awarded 3–0. Not errors, but the archive is not consistent about which it records.

### Duplicated matches

| Date | Home | Score | Away | Tournament | Venue | neutral |
|---|---|---|---|---|---|---|
| 1925-05-20 | China | 2–0 | Japan | Friendly | Manila, Philippines | TRUE |
| 1925-05-20 | Japan | 0–2 | China | Far Eastern Championship Games | Manila, Philippines | TRUE |
| 1921-05-30 | Japan | 0–3 | Philippines | Friendly | Shanghai, China | TRUE |
| 1921-05-30 | Philippines | 3–1 | Japan | Far Eastern Championship Games | Shanghai, China | TRUE |
| 1974-02-17 | Tahiti | 2–1 | New Caledonia | Friendly | Papeete, Tahiti | FALSE |
| 1974-02-17 | Tahiti | 1–2 | New Caledonia | Friendly | Papeete, Tahiti | FALSE |
| 1982-02-16 | Nepal | 1–1 | Bangladesh | Quaid-e-Azam International Tournament | Karachi, Pakistan | TRUE |
| 1982-02-16 | Bangladesh | 1–1 | Nepal | Friendly | Karachi, Pakistan | TRUE |
| 1982-02-17 | Oman | 1–0 | Nepal | Quaid-e-Azam International Tournament | Karachi, Pakistan | TRUE |
| 1982-02-17 | Nepal | 0–1 | Oman | Friendly | Karachi, Pakistan | TRUE |
| 1982-02-19 | Oman | 3–1 | Bangladesh | Quaid-e-Azam International Tournament | Karachi, Pakistan | TRUE |
| 1982-02-19 | Bangladesh | 1–3 | Oman | Friendly | Karachi, Pakistan | TRUE |

China v Japan 1925 and Japan v Philippines 1921 each appear once as a Friendly and once as a Far Eastern Championship Games match on the same day; the three 1982 Karachi matches appear once as Friendlies and once as Quaid-e-Azam International Tournament matches; Tahiti v New Caledonia 1974 appears twice with opposite scores.

### A row with the wrong opponent (found 21 November 2026)

| Date | Home | Score | Away | Tournament | Venue |
|---|---|---|---|---|---|
| 2017-05-13 | Egypt | 1–0 | Libya | Friendly | Cairo, Egypt |

Egypt's opponent in Cairo on 13 May 2017 was Yemen, not Libya (ESPN's match page, with Hesham Mohamed's goal; API-Football fixture 225775). It was played by Egypt's home-based team, and Wikipedia (Hesham Mohamed's page) calls it an unofficial friendly. Egypt v Libya, also 1–0, was played on 5 June 2017 and is in the archive on that date as well. Formline leaves the 13 May row out.

### Victory Internationals of 1945–46 filed as friendlies (9 rows; found 22 November 2026)

| Date | Home | Score | Away | Venue | Counted as a full international by |
|---|---|---|---|---|---|
| 1945-05-26 | England | 2–2 | France | London | France only |
| 1945-07-21 | Switzerland | 3–1 | England | Bern | Switzerland only |
| 1945-09-15 | Northern Ireland | 0–1 | England | Belfast | neither |
| 1945-10-20 | England | 0–1 | Wales | Birmingham (West Bromwich) | neither |
| 1946-01-19 | England | 2–0 | Belgium | London | Belgium only |
| 1946-04-13 | Scotland | 1–0 | England | Glasgow | neither |
| 1946-04-24 | England | 2–2 | Scotland | Manchester | neither |
| 1946-05-11 | England | 4–1 | Switzerland | London | Switzerland only |
| 1946-05-19 | France | 2–1 | England | Colombes | France only |

England, Wales and Ireland count none of the Victory Internationals as full internationals; France, Belgium and Switzerland count theirs; Scotland counts only its matches with Belgium (23 January 1946) and Switzerland (15 May 1946), which are also in the archive and are full internationals for both sides (Wikipedia, "Victory International"; RSSSF, "England – War-Time/Victory Internationals", headed "All matches are unofficial", and "Scotland – Unofficial Matches"; RSSSF's England–France list marks both matches "official for France but not" for England). The archive holds these nine but not the other three of the series (Scotland 2–0 Wales, 10 November 1945; Ireland 2–3 Scotland, 2 February 1946; Wales 0–1 Ireland, 4 May 1946).

The England 2–2 Scotland row is the Bolton Disaster Fund match at Maine Road, which was played on 24 August 1946, not 24 April (RSSSF, "Scotland Unofficial Matches 1946–1959"; London Hearts' Scotland records). 11v11 carries the same April date as the archive.

Formline leaves all nine out, as it leaves out matches against England's amateur side: with them, England v Scotland comes to 118 meetings against the official 116, England v Wales to 106 against 105, and England v Northern Ireland to 99 against 98.

### Older matches, country by country (begun 22 November 2026)

About 1,880 matches before 2014 are in World Football Elo Ratings and not in the archive, and had no second record. Each is now looked up in RSSSF's list of the country's internationals. A match goes in when RSSSF has it with the same score and without its mark for "unsure of status/not a full international" (an asterisk). Where the two give different days, Elo's is used and RSSSF's is named in the row's source. A match the archive already holds under another date is not added again.

**Kenya and Uganda** (RSSSF's lists by Barrie Courtney; 82 open matches looked at). 38 added: Ethiopia 7–1 Kenya (Olympic qualifier, 10 November 1963; RSSSF 13 November); Kenya's African Cup of Nations qualifiers of 1965 against Ethiopia (3–2 on 14 February, which RSSSF notes was later awarded to Ethiopia, and 1–2 on 4 April) and Sudan (2–4 on 11 April, 1–1 on 25 April); Kenya 3–4 Zambia, 19 December 1967; Kenya's friendlies of 1972, 1975–77, 1983, 1988, 1991–92 and 1996–97 with Tanzania, Ethiopia, Mauritius, Congo, Zambia, Malawi, Ivory Coast and Egypt; Tanzania 0–0 Kenya in the CECAFA Cup, 26 October 1974; the Olympic qualifiers of 1987 (Egypt v Kenya twice; Uganda v Mozambique and Zambia twice each); Uganda 0–2 Ghana, 1 December 1962; Congo 0–0 Uganda, 6 March 1969; Uganda 5–2 Somalia, 30 November 1972; Uganda 3–2 Rwanda, 14 November 1996; Uganda 0–0 Kenya, 4 April 1999; Uganda 3–1 Tanzania, 28 May 2003.

Left out, with the reason:

- RSSSF marks them as doubtful or not full internationals: Sudan 4–3 Kenya (12 April 1965), Kenya 1–0 Lesotho (15 December 1973), Tanzania 0–3 Kenya (11 November 1991), Malawi 0–0 Kenya (6 July 2008), Uganda 3–0 Libya (29 October 1972).
- RSSSF does not list them: Réunion 3–1 Kenya and Madagascar 0–3 Kenya (September 1959), Sudan 4–2 Kenya (1 January 1970), Kenya 0–0 Zanzibar (28 September 1971), Zanzibar v Kenya twice (July 1996), Malta 4–0 Uganda (6 October 1956), Tanzania 1–2 Uganda and Uganda 1–0 Somalia (January 1974), Zambia 2–1 Uganda (26 June 1999).
- The records conflict: Tanzania v Uganda on 5 and 7 December 1949 (RSSSF has a single 0–0 on 6 December); Egypt 3–0 Uganda, 2 October 2013 (RSSSF has 3–0 on 13 August and a doubtful 2–0 on 30 September, which the archive holds).
- No day is known: Uganda 7–2 Southern Rhodesia, 1959 (both records have it, neither dates it).
- Uganda 3–1 Guinea, 2 September 2000, was first held and went in with the second batch (see below).
- Dates in doubt, not changed: Ethiopia 0–0 Uganda and Uganda 2–1 Ethiopia (African Cup of Nations qualifiers) are 12 and 26 June 1977 in the archive, 2 and 9 October 1977 in both Elo and RSSSF.

**Tanzania, Ethiopia, Zambia and Malawi** (RSSSF's lists by Barrie Courtney, with Zimbabwe's read for the matches between them; about 125 open matches looked at). 48 added:

- Tanzania: 3–0 Ethiopia (7 July 1973), 4–1 Lesotho (9 December 1973; RSSSF 12 December), 1–0 Zambia (CECAFA Cup, 30 October 1974), Mozambique 1–2 Tanzania (20 December 1977), Tanzania v Mozambique 2–3 and 2–1 (4 and 8 February 1987), 3–2 Zanzibar (29 September 1997), Ethiopia 3–0 Tanzania and Tanzania 3–1 Ethiopia (14 April and 1 May 2002), 2–0 Burundi (CECAFA Cup, 4 December 2010).
- Ethiopia: the Olympic qualifiers with Egypt (1–4 and 2–5, 1956), Madagascar (1–2, 12 May 1979), Zimbabwe (2–3 and 1–0, October 1983) and Cameroon (0–4 and 1–1, early 1984); 2–0 Ghana (1 February 1976); Egypt 2–1 Ethiopia (10 November 1977); 3–0 Benin (26 March 2003).
- Zambia: the Olympic qualifiers with Sudan (2–2, 28 March 1976), Egypt (1–0 and 0–2, October 1983) and Ghana (2–0 and 0–1, January 1988); 3–0 Nigeria (25 July 1981); Eswatini 1–0 Zambia (19 April 1989); Zimbabwe 2–2 Zambia (21 December 1996); 2–0 Burkina Faso (13 December 1997); DR Congo 0–0 Zambia (15 November 2008).
- Malawi: Lesotho 4–3 Malawi (2 October 1966); 1–1 Eswatini (9 July 1969); Mozambique 1–0 Malawi (4 November 1981); the Olympic qualifiers with Rwanda (5–2 and 3–0, November 1986) and Cameroon (1–1 on 27 June 1987, RSSSF 17 June, and 0–3); Eswatini 0–0 Malawi (23 January 1990); Zanzibar 1–1 Malawi (28 May 2012); 0–1 Mozambique (6 July 2013).
- Eight qualifiers that were played and later annulled, which is why the archive lacks them: Tanzania 2–2 Ghana and Liberia 1–1 Tanzania (African Cup of Nations qualifiers, August 1992; Tanzania withdrew), Lesotho 0–2 Malawi (22 January 1995; Lesotho withdrew), Uganda 3–1 Guinea (2 September 2000; Guinea was disqualified), and Ethiopia's four World Cup qualifiers of 2008 (Morocco 3–0, Rwanda 1–2, Mauritania 1–0 away and 6–1 at home; Ethiopia was excluded). The archive already holds Tanzania's annulled World Cup qualifiers of 1992, so these are treated the same way. With them in, the tournament lines for Tanzania (1994), Lesotho (1996) and Ethiopia (2010) no longer read "Did not play qualifying".

Two archive dates put right, Elo and RSSSF agreeing: Malawi 4–1 Lesotho was played on 28 February 1976 (archive 8 February), and Botswana 2–1 Zambia on 1 October 1989 (archive 1 December).

Left out, with the reason:

- RSSSF marks them as doubtful or not full internationals: every match of Southern Rhodesia before 1980 in Zimbabwe's list (so Malawi v Southern Rhodesia in 1964, 1967 and 1969, and the Levy Cup matches with Northern Rhodesia of 1951–62); Tanzania's matches before independence; Zambia 4–1 Malawi (20 July 1964, asterisked in Zambia's list though not in Malawi's); Zambia 2–0 Madagascar (1967); Tanzania 3–1 Congo (7 June 1975); Ethiopia 3–0 China (8 December 1974); Zambia 1–1 Angola (2 November 1981); Saudi Arabia 1–0 Zambia (1986); Zambia's Blair Cup matches of August 1988; Ethiopia 4–1 Nigeria (28 May 1992); Zambia 1–0 Mozambique (28 December 2009), Nigeria 0–0 Zambia (6 January 2010) and South Africa 1–1 Zambia (11 January 2012); Cuba 1–0 Zambia at the 1980 Olympic Games.
- RSSSF does not list them: Tanzania v Zanzibar in the Gossage Cups of 1953–55 and on 24 December 1972; Lesotho v Tanzania twice (October 1973); Tanzania's three matches of January 1974; Tanzania 3–0 Mozambique (9 December 1975); Mozambique v Tanzania three times (June and July 1976); Tanzania 2–0 Mozambique (8 February 1977); Zambia 3–0 Nigeria (28 July 1981); Yemen DPR 1–0 Ethiopia (1983); Libya v Ethiopia twice (March 1992); Zimbabwe v Zambia twice (August 1995).
- The records conflict: Tanzania 1–0 Congo (8 July 1973; RSSSF 2–1 on 5 July, which the archive holds); Mozambique 3–2 Tanzania (26 June 1975; RSSSF 2–1 on 25 June); Mozambique 0–0 Malawi (22 June 1988; RSSSF 14 June, where the archive has 1–1); Tunisia 1–3 Malawi (6 December 1987; RSSSF and the archive have 2–3 on 2 December); Ethiopia 1–1 Sudan (1 June 2011; RSSSF has Sudan winning 2–1 on 28 May).
- No day is known: Ethiopia 4–0 Tanzania, January 1963 (both records).
- Abandoned: Malawi 0–1 Lesotho, 2 March 1976 (RSSSF: abandoned after 53 minutes). To go in marked as abandoned.
- Not yet looked up: Ethiopia 1–1 Malawi (CECAFA Cup, 4 December 2010).

**Mozambique, Eswatini, Lesotho, Botswana, Congo and Zanzibar** (RSSSF's lists by Barrie Courtney; about 155 open matches looked at). 52 added:

- Mozambique: 3–1 Zimbabwe (1 July 1980); 1–2 Madagascar (28 June 1981); 2–0 Lesotho (13 August 1981); the Olympic qualifiers of 1983 with Lesotho (3–0, 0–0) and Zimbabwe (0–1, 0–2); 0–3 Angola (25 June 1985); Guinea-Bissau 3–3 Mozambique (Cape Verde, 7 July 1985); 1–0 Algeria (7 January 1996); Eswatini 1–1 Mozambique (12 December 1997); 0–1 Ghana (25 June 2004); Namibia 3–0 Mozambique (22 February 2012).
- Eswatini: the Olympic qualifiers with Zimbabwe (0–2 and 1–6, June 1987); Botswana 2–1 Eswatini (31 July 1988).
- Lesotho: Namibia 1–0 Lesotho (Eswatini, 6 January 2001).
- Congo: 5–1 Cameroon (28 November 1961); 4–2 Chad and 10–0 Niger (Jeux de l'Amitié, Abidjan, December 1961); 3–1 Senegal (29 March 1964); 4–1 Chad and 2–1 Gabon (Coupe des Tropiques, July 1964); DR Congo 2–1 Congo (25 December 1965); Ghana 3–0 Congo (Kinshasa, 1 July 1966); Senegal 1–0 Congo (10 December 1967); Ivory Coast 0–0 Congo (22 December 1968); 2–0 Gabon (3 February 1969); 7–1 Chad (13 July 1972); Cameroon 3–1 Congo (UDEAC Cup final, 23 July 1975); Chad 2–2 Congo (13 June 1976); the Central African Games of 1976 (2–1 Central African Republic, 4–1 Chad, 1–0 Gabon, 2–3 Cameroon), 1981 (2–1 Gabon, 3–1 Angola, 0–0 Cameroon) and 1987 (0–3 Cameroon, 3–2 Gabon); 2–0 DR Congo (1 December 1977); Burkina Faso 0–0 Congo (30 July 1984); 0–0 Senegal (26 November 1989).
- Nine more annulled African Cup of Nations qualifiers: Congo 2–0 Chad (30 August 1992; Chad withdrew), Congo 1–1 Gambia and Gambia 1–1 Congo (September 1994 and April 1995; Gambia withdrew), Lesotho's five of 1994–95 (Zimbabwe 5–0, Cameroon 2–0 for Lesotho, DR Congo 3–0, Zimbabwe 2–0, Cameroon 4–1; Lesotho withdrew), and Ghana 1–0 Mozambique (24 January 1999; Ghana became co-host). Wikipedia's pages for the 1994 and 1996 qualifying competitions confirm the withdrawals and the annulments.

Two more archive dates put right, Elo and RSSSF agreeing: Congo 4–4 Cameroon and Congo 11–0 Chad were played on 14 February and 28 March 1965, not 1964.

Left out, with the reason:

- **The CEMAC Cup, 2003 to 2007** (Congo's twelve matches with Gabon, the Central African Republic, Equatorial Guinea and Chad). Both records have them and RSSSF does not mark them, but the archive holds no CEMAC Cup match at all and the competition was for home-based players. Held until a third record says whether the associations count them. Counted since 20 Dec 2026: FIFA's match record lists them as International "A" matches (Seb: "count em").
- RSSSF marks them as doubtful: Congo's matches before independence and at the Jeux de l'Amitié of 1960; Congo 3–1 Northern Rhodesia (1961); Ivory Coast 1–1 Congo (30 November 1969); Botswana 3–1 Eswatini (30 September 1974); Botswana 1–0 Zimbabwe (30 September 1988); Eswatini 4–4 Zimbabwe (1 April 1990); South Africa 1–0 Eswatini (29 May 2008); Malawi 1–0 Lesotho (23 May 2009); Ivory Coast 1–0 Zanzibar (1 December 2010); Mozambique 0–0 Eswatini (13 March 2013). Malawi 0–1 Lesotho of 2 March 1976 is both abandoned and asterisked in Lesotho's list.
- RSSSF does not list them: every Mozambique match before June 1975 (thirteen with Angola from 1965 to 1972, one with Eswatini); the independence-day matches between Eswatini, Botswana and Lesotho from 1970 to 1978 (eleven); Mozambique's matches with Tanzania, Zanzibar and Congo in 1975–77; Mozambique 0–0 Zimbabwe (21 June 1981); Zanzibar v China twice (December 1971) and v Lesotho (1973); Congo 4–2 Romania (1968); Congo's three matches at the Francophone Games of 1989; Réunion 1–1 Congo (1987); South Africa 5–0 Lesotho (2007) and 6–2 Eswatini (2010).
- The records conflict: Togo 1–3 Congo (Elo 16 April 1975, RSSSF 6 April; 11v11 has no Togo v Congo match in 1975, looked at on 1 December; nor does National Football Teams, whose Congo 1975 page has only the Nigeria qualifiers); Gabon v Mozambique in January 2010 (Elo 1–0 on the 3rd; RSSSF and the archive 2–0 on the 6th).
- Possibly already held under another date: DR Congo 4–1 Congo (Elo and RSSSF 3 July 1966; the archive has the same score on 22 January 1967); Congo 2–0 Togo (Elo and RSSSF 12 February 1984; the archive has the same score on 24 March 1983). Malawi 8–1 Botswana and Eswatini 2–0 Malawi are 13 and 20 July 1968 in the archive and on Wikipedia, 6 and 7 September 1968 (Eswatini's independence) in Elo and RSSSF.
- Two matches on one day: Zimbabwe 6–1 Mozambique (19 April 1981, a tournament in Zimbabwe) was played the day Mozambique drew 3–3 with Zaire in a qualifier at home; one of the two sides was not the first team.
- Abandoned: Cameroon 1–2 Congo (30 December 1977, abandoned after 84 minutes).

**Ghana, Cameroon, Gabon, Chad, the Central African Republic and DR Congo** (25 November 2026; RSSSF's lists by Barrie Courtney; about 140 open matches looked at). 63 added:

- Ghana (23): 5–0 Nigeria (24 February 1963); Ivory Coast 1–0 Ghana (2 January 1965); DR Congo 2–0 Ghana (30 April 1967); 0–0 Ivory Coast (16 May 1968); Togo 2–7 Ghana (1 September 1971); Ivory Coast 0–3 Ghana (12 September 1976); 4–1 Mali (25 June 1978); 1–0 South Korea (Merdeka Tournament, 17 August 1982); Guinea 0–1 Ghana (in Gambia, 4 February 1984); 2–0 Sierra Leone (12 November 1995); the Olympic qualifiers with Senegal (1972 and 1987), Liberia (1980), Gambia and Nigeria (1983) and Cameroon (1987); and three annulled African Cup of Nations qualifiers (3–0 Burkina Faso, 30 August 1992; Gambia 1–2 Ghana, 12 November 1994; Cameroon 1–3 Ghana, 4 October 1998).
- Cameroon (16): 9–0 Chad (16 April 1965) and 3–0 Chad (3 January 1978) in All-African Games qualifying; 5–0 Mali (Guinea, 28 September 1966); Senegal v Cameroon twice (March 1967); the Central African Games of 1976 (5–0 Rwanda, 5–0 Burundi, 0–0 Gabon, 3–0 Central African Republic), 1981 (0–0 Angola, 0–0 Gabon) and 1987 (2–0 Gabon, 3–0 Chad); the Olympic qualifiers with Angola (1983); 0–1 Egypt (19 July 1992).
- Gabon (12): 2–1 Chad (Coupe des Tropiques, 12 July 1964); 3–1 Central African Republic (30 November 1966); 2–2 Ivory Coast (24 March 1967); the Central African Games of 1976 (4–1 Burundi, 3–0 Rwanda, 3–1 Central African Republic), 1981 (1–1 Angola) and 1987 (3–1 Chad); the Olympic qualifiers with Tunisia (1983); 4–0 Mali (23 November 1988); 2–3 Tunisia (3 January 1989).
- Chad and the Central African Republic (5): Chad 2–3 Togo (30 April 1965); Central African Republic 1–0 Chad (1 May 1972, and again at the Central African Games on 2 July 1976); Equatorial Guinea 2–0 Chad (8 February 2011); Central African Republic 1–1 Burkina Faso (Jeux de l'Amitié, 26 December 1961).
- DR Congo (7): 2–0 Senegal (27 March 1964); 1–0 Central African Republic and 1–0 Gabon (Coupe des Tropiques, July 1964); 8–2 Central African Republic (16 April 1965); Togo 0–0 DR Congo (23 November 1975); Angola v DR Congo 1–2 and 0–2 (27 and 29 June 1990).

Three archive dates put right, Elo and RSSSF agreeing: Ghana 4–1 DR Congo was played on 3 January 1965 (archive 14 April 1965, a day DR Congo played Cameroon); Ghana 0–1 Togo on 27 June 1971 (archive 27 October); DR Congo 4–1 Congo on 3 July 1966 (archive 22 January 1967).

Left out, with the reason:

- **The CEMAC Cup** (about thirty matches from 2003 to 2007 between Congo, Gabon, Chad, the Central African Republic and Equatorial Guinea). RSSSF's page for the 2008 edition says most if not all teams used home-based players only; its lists asterisk Cameroon's matches in it and Chad's of 2010. Counted since 20 Dec 2026 from FIFA's match record (24 matches, 2003–07), which lists them as International "A" matches; Cameroon's amateur side's matches stay out, since FIFA does not list them. FIFA lists no CEMAC Cup match after 2007.
- Before independence, so the other side's standing is not known: Gold Coast 2–0 French Tunisia (31 May 1954), Ghana 3–2 French Togoland (13 February 1958), and the undated matches of 1938 to 1959.
- RSSSF marks them as doubtful: Bulgaria 10–0 Ghana (1968) and Poland 4–0 Ghana (1972) at or before the Olympic Games; Ghana 1–1 Sierra Leone (1 December 1972); Ghana's matches of 4 and 6 February 1987; Ghana 1–0 Guinea (26 March 1989); Ghana 2–2 Mali (27 June 1991); Benin 0–0 Ghana (1996; RSSSF 18 September); Cameroon's LG Cup matches of 2003.
- RSSSF does not list them: Ghana v Ukraine twice (1966), Togo 1–0 Ghana (1964), Ghana 2–1 Benin (1967), Togo 2–0 Ghana (1976), Gambia 0–1 Ghana (1990), Ghana 1–0 Burkina Faso and Nigeria 0–0 Ghana (1991), South Korea 3–1 Ghana (1993), Senegal 1–1 DR Congo (1965), Gabon 0–2 Togo (1979), DR Congo 3–1 Guinea (1980), Algeria 3–1 Chad (2010), and the Francophone Games of 1989.
- The records conflict: China v Ghana, 29 May 1978 (Elo has China winning 2–0, RSSSF Ghana).
- No day in one record or both: Gabon v Equatorial Guinea twice (1966), Benin 1–0 Gabon and Ivory Coast 2–0 Gabon (1971), Ivory Coast 2–2 Cameroon and Mali 0–0 Cameroon (September 1964), Ghana 1–1 Sierra Leone (June 1967), Ivory Coast 2–2 Ghana (March 1978), Saudi Arabia 1–1 Cameroon (1983).
- Abandoned: Ivory Coast 2–1 Central African Republic (22 April 1973, abandoned at half-time), as well as Cameroon 1–2 Congo (30 December 1977).

**West and North Africa** (26 November 2026; RSSSF's lists by Barrie Courtney for Senegal, Ivory Coast, Togo, Benin, Burkina Faso, Guinea, Mali, Sierra Leone, Liberia, Gambia, Guinea-Bissau, Niger, Tunisia, Algeria, Morocco, Libya and Sudan, and RSSSF's older list for Nigeria; about 340 open matches looked at). 99 added, and two abandoned matches shown:

- All-African Games qualifying in Lagos, December 1964 to January 1965 (6): Dahomey 4–2 Niger, Nigeria 6–1 Upper Volta, Upper Volta 2–0 Dahomey, Togo 2–1 Upper Volta, Dahomey 2–2 Togo, Niger 2–2 Upper Volta. And of 1972 (5): Upper Volta 2–0 Niger, Dahomey 3–2 Upper Volta, Niger 2–2 Dahomey, Upper Volta 3–1 Dahomey, Dahomey 1–0 Niger. And of January 1978 (2): Nigeria 2–0 Benin, Libya 1–0 Tunisia.
- Olympic qualifiers (20): Libya v Algeria (1967, both legs); Nigeria 1–1 Senegal (1971); Togo 1–1 Senegal (1975); Mauritania v Gambia, Senegal v Benin, Nigeria v Togo and Sudan v Egypt (1983, both legs of each); Sierra Leone v Tunisia, Liberia v Nigeria and Sudan v Algeria (1987, both legs of each); Algeria v Nigeria (January 1988, both legs).
- Played and later annulled (18): Burkina Faso 1–1 Liberia (16 August 1992); Togo's six 1994 African Cup of Nations qualifiers (Senegal 2–0, 0–0 Algeria, 0–0 Guinea-Bissau, Sierra Leone 0–0 in Guinea, 1–1 Senegal, Algeria 4–0); Guinea-Bissau's three of 1994 (1–3 Tunisia, Mauritania 1–1, 1–4 Senegal); Sierra Leone 2–0 Gambia (7 January 1995); Sudan 0–3 Zimbabwe (6 October 1996); Morocco 3–0 Sierra Leone (3 October 1998); Nigeria's three of 1998–99 (Burkina Faso 0–0, 2–0 Burundi, Senegal 1–1); Guinea's two World Cup qualifiers of 2000 (3–0 Zimbabwe, Burkina Faso 2–3). Wikipedia's pages for the 1994, 1996, 1998 and 2000 qualifying competitions give the withdrawals; RSSSF's page for the 2000 tournament marks Nigeria's and Sierra Leone's matches annulled.
- Other competitive matches (6): Ivory Coast 2–0 Upper Volta (African Cup of Nations qualifier, 31 March 1977); Algeria 0–1 Tunisia (African Cup of Nations qualifier, 22 January 1999); Egypt 2–1 Libya and Libya 3–2 Lebanon (Pan Arab Games, Casablanca, September 1961); Algeria 1–1 Tunisia (Mediterranean Games, Split, 23 September 1979); Malaysia 2–0 Morocco (Merdeka Tournament, 15 October 1980).
- Friendlies and small tournaments (the rest): Liberia 2–0 Ivory Coast (1960); Gambia v Senegal twice (1961); Liberia 1–0 Gambia (1965); Senegal v Mali twice (1968); Dahomey 1–0 Gabon (1971); Guinea 3–2 Cuba and Algeria 0–1 Cuba (May 1974); Upper Volta 3–1 Senegal (1974); Niger 4–1 Upper Volta and Mali 0–0 Ivory Coast (1975); the Zone II tournament in Bissau (Guinea-Bissau 1–1 Senegal and Mali 3–1 Senegal, June 1975; Gambia 2–2 Mali, April 1977); Mali 0–0 Gambia (1983); Congo 2–0 Togo (1984); Mali 1–2 Niger and Gambia 0–0 Senegal (1989); Morocco 0–0 Senegal (1990); Niger 0–0 Togo (1994); Egypt 0–0 Mali (1996); Mali 0–0 Senegal, Kuwait 8–1 Mali and United Arab Emirates 3–0 Togo (1997); Togo 1–2 Burkina Faso (1999); Benin 0–1 Equatorial Guinea (2006); Morocco 3–1 Syria (1958); Tunisia 8–1 Taiwan (in Italy, 1960); Algeria 1–1 Egypt (1963); Morocco 0–1 Uruguay (1964); Libya 0–1 Sudan (1970); Algeria 1–2 Tunisia (1974); Kuwait 0–1 Tunisia (1987); Tunisia 1–0 Algeria and United Arab Emirates 2–0 Algeria (1988); Egypt v Tunisia three times (1989; RSSSF has 30 May for the first, Elo 29 May); Tunisia 1–1 Algeria (1992); Oman 0–1 Algeria twice (May 1996).

Two abandoned matches shown and never rated: Tunisia 2–2 Nigeria (African Cup of Nations qualifier, 10 December 1961, stopped after 64 minutes and awarded 2–0 to Tunisia) and Nigeria 1–1 Tunisia (third-place match of the 1978 African Cup of Nations, 16 March 1978, stopped after 42 minutes when Tunisia left the field and awarded 2–0 to Nigeria; RSSSF's Nigeria list has 17 March).

Three archive dates put right, Elo and RSSSF's lists for both sides agreeing: Togo 0–2 Ivory Coast was played on 9 April 1967 (archive 16 August); Upper Volta 0–1 Mali on 12 February 1967 (archive 15 November); Mali 4–0 Upper Volta on 26 February 1967 (archive 27 September). That leaves the archive with two Upper Volta home matches on 12 February 1967: RSSSF has the other, Upper Volta 1–2 Algeria, on 11 January 1967, but Elo does not differ from the archive there, so it stays. Looked at again on 1 December: National Football Teams and wildstat also have 12 February, 11v11 the 15th (and Upper Volta 0–1 Mali on the 26th), so the two-matches-one-day clash is not settled either way and both stay as they are.

Left out, with the reason:

- **The West African (CSSA) Nations Cup of 1987 in Monrovia** (nine matches). RSSSF's Liberia list says Nigeria and Togo sent under-20 sides, and its Togo list asterisks every match.
- **The CEDEAO matches of June and July 1991 in Nigeria** (nine matches): RSSSF asterisks them ("CEDEAO Commemorative Match") or does not list them. Likewise Gambia 0–1 Ghana (28 May 1990).
- **CECAFA Cup 2010, Ivory Coast as guests** (three matches): asterisked; and Nigeria 0–0 Zambia (6 January 2010), which RSSSF lists as not a full international (two halves of 40 minutes behind closed doors).
- Sides before independence or before a federation existed: Algeria's FLN team (1958–60) and the Algeria v Tunisia league selections of 1932–35; French Togoland, French Dahomey, French Sudan and the Ivory Coast selections of 1954–60; Libya 15–1 Oman and Egypt 14–0 Aden at the 1965 Pan Arab Games.
- RSSSF marks them as doubtful: Senegal 1–1 DR Congo (1965, abandoned); Senegal 4–4 Guinea (1968); Ivory Coast 1–1 Congo (30 November 1969); Guinea 1–2 Cuba (14 May 1974); Guinea 1–0 Senegal (26 November 1980); Senegal 1–1 South Korea B (1982); Guinea-Bissau 3–1 Guinea (1987); Nigeria 1–1 Benin (2 January 1965); Hungary v Tunisia (1959, 1960); Switzerland v Morocco (1961, 1966); Morocco 2–2 Egypt (1961); Libya's tournament of March 1964; Libya 3–2 Egypt (7 July 1970) and Libya 2–2 Algeria (5 July 1970, asterisked in Libya's list only); the Soviet Union v Algeria (1971); Saudi Arabia 1–1 Tunisia (Arab Cup 1988); United Arab Emirates 0–0 Mali (1997); Libya 2–0 Ivory Coast (2000); the Arab Cup qualifiers of December 2002; Libya 3–0 Sudan (2007); Qatar 5–2 Libya (2008); Algeria 3–1 Chad (2010); Egypt 1–1 Sudan (2012); Ivory Coast 2–1 Mali (2012); the friendlies of Niger, Gambia, Togo and Equatorial Guinea in 2013.
- The records conflict: Morocco 2–1 Nigeria (Olympic play-off, March 1964: Elo 26 March in Dakar, RSSSF's Morocco list 28 March, its Nigeria list 24 March in Cairo; looked at again on 1 December: 11v11 has 24 March in Cairo, RSSSF's Olympic qualifying page, wildstat and ESPN have Dakar, so neither the day nor the city is settled; on 1 December the city was settled as Dakar, which RSSSF's Olympic qualifying page, ESPN, Wikipedia and Nigerian press retrospectives all give, but the day is still 24 March (11v11, RSSSF's Nigeria list) against 28 March (RSSSF's Morocco list, Wikipedia's group page), with Elo's 26th; counted on 8 December under the "Date unconfirmed" rule, on the middle day, 26 March, with all three days in its note); Tunisia v Egypt, Algeria 3–0 Morocco, Upper Volta v Niger and Gambia v Burkina Faso: added on 1 December, see "Held matches settled by a third record" below; Saudi Arabia v Morocco (September 1976: opposite winners); Kuwait 3–3 Morocco (1982: different day and venue; looked at again on 1 December: National Football Teams has Morocco 3–3 Kuwait on 21 May in Rabat, as Elo has the day, but 11v11 has 2 June in Rabat, so the day is still two against two; settled and added on 1 December on 21 May in Rabat: 11v11 has the match twice, on 2 June and on 21 June, when Kuwait was at the World Cup in Spain, so its date carries less weight than Elo's and National Football Teams' 21 May); Tunisia v Malawi (December 1987); Cape Verde v Senegal (1 July 1990; neither 11v11 nor National Football Teams has a Cape Verde v Senegal match in 1990); Togo 1–3 Congo (April 1975; 11v11 has no Togo v Congo match that year); Liberia 0–0 Senegal (6 May 1967, where RSSSF and the archive have 1–1 on 9 April); Ghana 2–1 Benin (1967; 11v11 has Ghana 2–1 Dahomey on 2 April, as Elo has, but Ghana's RSSSF list leaves it out); Ethiopia v Sudan (2011: looked at again on 1 December: RSSSF, 11v11, wildstat and National Football Teams all have only Ethiopia 1–2 Sudan on 28 May in Addis Ababa, so Elo's 1–1 on 1 June stays out and the archive's 1–2, dated 29 May, is moved to the 28th).
- RSSSF does not list them: the Soviet Union's matches with Algeria (1964, 1966, 1968), Tunisia (1967) and Senegal (1969); Hungary v Senegal (1971) and Morocco (1963); Ivory Coast v Senegal twice (1968); Ivory Coast v Niger twice (1968); Sierra Leone v Guinea (1972, 1974, 2010); Liberia 1–0 Ivory Coast (1974); Liberia 3–1 Sierra Leone (1975); Ivory Coast 1–2 Upper Volta (27 July 1975); Togo's friendlies of 1964, 1976 and 1979; Nigeria 3–2 Libya (1967); Libya 2–3 Tunisia (1965); Uganda 3–0 Libya (1972); Libya 0–1 South Korea (1976); Algeria's matches at the 1985 Pan Arab Games and the 1988 Arab Cup; Canada 3–1 Burkina Faso (1989); Libya v Ethiopia twice (1992); Guinea-Bissau 1–4 Ivory Coast (2001); Ivory Coast, Liberia and Equatorial Guinea in February 2009; Egypt 4–0 Libya (2012).
- No day in one record or both: the matches of 1938 to 1959 without a date; Sierra Leone v Gold Coast (1956, 1957); Ghana 1–1 Sierra Leone (June 1967); Cape Verde 2–0 Guinea-Bissau (July 1978); the Cape Verde tournament of July 1980; Guinea v Libya twice (1981); Sudan's other matches at the Al-Jalaa tournament of 1970; Kuwait 2–0 Morocco (1973) and Kuwait 2–0 Libya (1974); Niger 1–0 Upper Volta (April 1965).
- Abandoned, the minute known from one record only: Guinea-Bissau 0–0 Senegal (14 June 1975, stopped after 77 minutes).
- Not checked yet, because Egypt's and the Asian sides' lists have not been read: Egypt's matches with Lebanon, Syria, Jordan, Iraq, Kuwait, Greece and Bulgaria; Egypt 2–1 Zimbabwe (the World Cup qualifier of 28 February 1993 that FIFA ordered replayed); Nigeria v Zimbabwe (Olympic qualifiers, October 1987); Angola 5–3 Gambia (July 1978; RSSSF's Gambia list has 3 July, Elo 4 July); United Arab Emirates 2–1 Mauritania (1997).

**The rest of Africa** (26 November 2026, evening; RSSSF's lists by Barrie Courtney for Zimbabwe, Angola, Madagascar, Mauritius, Réunion, Cape Verde, Somalia, Rwanda, Burundi, Namibia, Equatorial Guinea, Mozambique and Djibouti; RSSSF's overview of South Africa; RSSSF's note of Egypt's matches not counted as full internationals; for Egypt's other opponents, Wikipedia's results pages and RSSSF's tournament pages; about 155 open matches looked at). 14 added:

- Egypt 4–0 Lebanon (Pan Arab Games, Casablanca, 8 September 1961; Wikipedia's Lebanon results page agrees with Elo; RSSSF's Lebanon list has 29 August).
- Egypt 2–1 Zimbabwe (World Cup qualifier, Cairo, 28 February 1993): played, then annulled by FIFA after crowd trouble and replayed in Lyon on 15 April 1993 (0–0, already in the archive). Counted as played, with the annulment in its note.
- Zimbabwe 0–0 Nigeria and Nigeria 2–0 Zimbabwe (Olympic qualifiers, 4 and 17 October 1987).
- Burundi 6–2 Rwanda (Central African Games, Libreville, 1 July 1976).
- Seychelles 3–1 Mauritius (Indian Ocean tournament, 28 June 1976).
- Angola 5–3 Gambia (Cape Verde independence tournament, 4 July 1978; RSSSF's lists for both sides have 3 July).
- Angola 0–0 Madagascar and Madagascar 2–0 Zimbabwe (Mozambique independence tournament, 23 and 25 June 1981; RSSSF has 26 June for the second; Wikipedia's Angola page has the first as 1–1).
- Zimbabwe 1–1 Réunion (18 July 1982); Réunion 0–0 Mauritius (6 July 1983, at Réunion in both RSSSF lists); Réunion 2–0 Mauritius (20 December 2009).
- Malawi 1–0 Zimbabwe (Malawi independence tournament, 11 July 1992).
- Namibia 1–1 Eswatini (10 September 2014).

One archive date put right: Mauritius 2–0 Seychelles was played on 20 September 1978 in Réunion (archive 15 May 1978), RSSSF's Mauritius list and Elo agreeing.

Left out, with the reason:

- **England's FA tours of South Africa** (1910, 1920, 1929, 1939) and **Wales and England v South Africa** (1924): RSSSF's South Africa overview calls the touring side an English FA selection; matches against England's amateur and FA sides are out by rule.
- **Before independence**: Angola v Mozambique (14 matches, 1965–72; neither list has them); Southern Rhodesia v Northern Rhodesia (1931–62); Mauritius v Southern Rhodesia (October 1963, asterisked); Cape Verde v Guinea-Bissau (1960); Aden 4–2 Djibouti (1961); Madagascar 0–3 Kenya (1959).
- **The Indian Ocean tournaments of 1947, 1949, 1950 and 1963** (Madagascar, Mauritius, Réunion): RSSSF asterisks them in all three lists, except Madagascar 6–1 Réunion, which RSSSF dates 15 September 1963 and Elo 3 October 1959. The Mauritius v Réunion matches of 1932–33 are in no RSSSF list.
- **Egypt's matches with club, youth and military sides**, from RSSSF's own note: Kuwait Sport Club (14 November 1985), Saudi Arabia's youth team (9 July 1988); and, from RSSSF's appearance lists, Lokomotiv Moscow (21 July 1969) and Iraq's military team (9 November 1969). Egypt 1–1 East Germany (19 February 1964) was part of East Germany's Olympic build-up, which its own list does not count.
- RSSSF marks them as doubtful: Zambia 2–0 Zimbabwe (Blair Cup, 1988), Botswana 1–0 Zimbabwe (1988), Eswatini 4–4 Zimbabwe (1990), Cape Verde 1–0 Senegal (1990), Guinea-Bissau 0–1 Cape Verde (1995), Somalia 1–1 Sudan (1983), Angola 1–0 Ethiopia (2014), Equatorial Guinea 0–1 Togo (2013), Rwanda 2–1 Ivory Coast (CECAFA 2010), Syria 1–1 Egypt (July 1995; RSSSF has 0–0 on 9 July, not a full international), Egypt 1–1 Sudan (Arab Cup 2012).
- The records conflict: Greece v Egypt (Elo has 3–0 on 21 October and 2–2 on 28 November 1951; the other records have Egypt 0–2 Greece on 18 October and Greece 1–0 Egypt on 25 November 1951, and Greece 2–2 Egypt on 28 November 1952); Egypt 0–0 Bulgaria (14 January 1955; the others have 1–0 on 7 January); Lebanon 0–0 Egypt (Mediterranean Games 1963; Wikipedia has Egypt winning 2–0 on 26 September); Cape Verde 2–0 Guinea-Bissau (RSSSF 1 July 1978, Elo 4 July); United Arab Emirates 1–0 Egypt (Elo 31 January 1990; the archive and RSSSF have 27 January); Egypt 0–3 Hungary (Elo 21 February 1954; every other record has only the match of 12 February, already in the archive).
- Two Mozambique sides on one day: Zimbabwe 6–1 Mozambique (19 April 1981) was played the same day as Mozambique 3–3 Zaire, an African Cup of Nations qualifier in Maputo (RSSSF's Mozambique list), so the side in Zimbabwe was not Mozambique's first team.
- **Mauritius v Réunion, 1986**: Elo and RSSSF's lists have Mauritius 1–0 Réunion (13 July) and Réunion 0–0 Mauritius (20 July); the archive has Mauritius 0–1 Réunion (6 June) and Réunion 0–0 Mauritius (13 June). Probably the same two matches with wrong dates and one score reversed; held until a third record settles it.
- RSSSF does not list them: South Africa's friendlies with Lesotho (2007), Eswatini (2008, 2010), Mauritius (2009), Namibia (2009) and Zambia (2012); Zimbabwe's matches with Mozambique (21 June 1981) and Zambia (August 1995), Japan 0–0 Zimbabwe (2010); Tanzania 5–2 Somalia and Uganda 1–0 Somalia (January 1974), Tunisia 6–0 Somalia (1981); Burundi 3–2 Rwanda (1974); Réunion 0–1 Madagascar (1987); Madagascar's Francophone Games matches of 1989; Equatorial Guinea's friendlies with Liberia and Ivory Coast (February 2009) and São Tomé and Príncipe (2014); Nigeria 2–1 Egypt (1960).
- No day in one record or both: Gabon v Equatorial Guinea (1966, twice), São Tomé and Príncipe v Rwanda (June 1977, twice), Cape Verde 1–2 Guinea-Bissau (July 1980), Zambia 2–0 Madagascar (July 1967), Egypt 4–3 Kenya (1963), Egypt 3–0 Syria (Mediterranean Games 1955: Elo 25 July, Wikipedia's tournament dates end on 23 July), Northern Rhodesia v South Africa (1949, 1956).
- Not looked up yet: Jordan 1–6 Egypt (27 June 1969); Palestine 2–2 Egypt (7 April 1934); Seychelles' and São Tomé's other early matches.
- Out of the site's scope: Mayotte (not counted as a national team on the site).

**The Caribbean** (27 November 2026: Suriname, Guyana, Curaçao and the Netherlands Antilles, Aruba, Bonaire, Trinidad and Tobago and Cuba; about 330 open matches looked at). RSSSF's lists for Suriname, Guyana, the Dutch Antilles/Curaçao, Aruba, Trinidad and Tobago and Cuba (Barrie Courtney), Karel Stokkermans' page on Suriname's national-holiday football events (1910–1951) and RSSSF's match details for the 1950 Central American and Caribbean Games and the CONCACAF Olympic qualifiers of 1960–1988.

27 added:

- Suriname 2–0, 1–4 and 2–0 against a combined British Guiana team (31 August, 7 and 8 September 1930), and Suriname 1–1 and 2–1 British Guiana (13 and 16 September 1938): the Suriname FA's (S.V.B.) own selection in each.
- Guatemala 2–1 Aruba (Willemstad, 7 August 1949); Curaçao 2–1 and 1–2 Aruba (18 and 19 June 1955); Curaçao 2–2 El Salvador (Willemstad, 3 September 1950; RSSSF 4 September).
- The 1950 Central American and Caribbean Games in Guatemala City: Curaçao 11–1 Nicaragua (2 March), Curaçao 3–0 Haiti (5 March), El Salvador 3–1 Curaçao (10 March), Guatemala 0–2 Curaçao (11 March), and **Costa Rica 1–0 Curaçao (27 February), shown as abandoned and not rated**: stopped after 87 minutes when the crowd invaded the pitch; Costa Rica refused to carry on and left the Games.
- Haiti 8–2 Cuba (Pan American Games, Chicago, 28 August 1959), which RSSSF's Cuba list counts.
- Cuba 0–2 Suriname and Cuba 0–5 Costa Rica (CCCF Championship, Havana, 15 and 21 February 1960; RSSSF's Suriname list dates the first 18 February).
- Suriname 6–1 Panama (Olympic qualifier, Mexico City, 20 March 1964).
- Guyana 1–4 Trinidad and Tobago (3 September 1964), a separate match from the 1–1 draw the next day, which the archive holds.
- Guyana's Olympic qualifiers of 1987 against the Bahamas (3–1 away, 3–0 at home) and Dominican Republic 1–2 Guyana (7 June 1987). RSSSF's 1988 qualifying details note that CONCACAF teams had no eligibility limits.
- Suriname 4–0 Guyana (Caribbean Cup qualifier, 10 April 1992).
- Bulgaria 5–2 Cuba (4 May 1983); Cuba 2–1 Belize (4 June 2001); Trinidad and Tobago 5–0 St Vincent and the Grenadines (7 October 2006); Guyana 2–1 Cuba (22 February 2008), a separate match from the 0–0 two days later.

One archive date put right: Suriname 1–2 British Guiana, the first match of Suriname's FA, was played on 28 August 1921 in Paramaribo (archive 28 January), RSSSF's Suriname list, its page on the 1921 visit and Elo agreeing.

Left out, with the reason:

- **Rival-federation and club sides in Suriname, 1924–1948**: most of Elo's Suriname v Guyana matches of those years (the "Walcott Cup" and "Amo Amateur Cup" series) were played by the K.V.B. and N.G.V.B., a rival Catholic federation, not the S.V.B.; and their opponents were often Georgetown club teams ("Team McLean", "Team Nobrega", Everton F.C., a "Demerara XI" of two clubs in 1941). Elo's Suriname v Curaçao matches of 1947 and 1948 were the N.G.V.B. against K.S.C., a Curaçao club. RSSSF (Karel Stokkermans' page) gives the sides for each.
- **The archive's Suriname 2–1 Guyana of 27 August 1923** was the S.V.B. against G.F.C., a Georgetown club (RSSSF's page; its Suriname list asterisks the match). Taken out on 1 December: RSSSF's Guyana list counts it, but its Suriname list and its page on the match both show a club opponent, so Suriname's side of the rule (both associations must count it) is not met.
- **Bonaire before 2010** (about 45 matches with Aruba and Curaçao, 1934–1988): island selections inside the Netherlands Antilles. Neither the Aruba nor the Dutch Antilles list has them, and the archive has no Bonaire match before the ABCS tournament of 2010. Curaçao 4–0 Bonaire (28 February 2010) is also in no list.
- **Olympic, Pan American and Central American Games matches the national lists leave out**: RSSSF's Cuba list (updated 2025) and Trinidad and Tobago list count no Olympic qualifier and no Pan American or Central American Games match after 1959, so these stay out for both sides: Cuba's Olympic qualifiers of 1967–84 (with El Salvador, Jamaica, Barbados, Suriname, Trinidad and Tobago, Haiti, Guatemala and Costa Rica), Trinidad and Tobago's of 1967–88 (with Suriname, Curaçao, El Salvador, Barbados and the USA), the Pan American Games of 1967, 1971, 1979, 1983 and 1987 and their qualifiers, Cuba's Central American and Caribbean Games of 1974 and 1986 (those of 1982 count since 20 Dec 2026, as FIFA's match record lists them as International "A" matches, as it does Trinidad and Tobago's four games at the 1978 Games), and Cuba 0–0 Poland and Cuba 1–0 Zambia at the 1976 and 1980 Olympics. The Olympic qualifiers between Suriname and Curaçao (1959, 1963) and Suriname's of 1971 and 1979–80: RSSSF's Suriname list gives other dates (it has the 1963 legs in February 1964), though RSSSF's match details agree with Elo; held until the lists agree. Olympic matches with the USA, Mexico and Canada stay out: those countries kept their Olympic sides apart.
- RSSSF marks them as doubtful: Suriname v Aruba (30 September and 2 October 1935, in Suriname's list though not Aruba's); British Guiana 3–0 Suriname (5 September 1929); Guatemala v Guyana and Mexico 9–0 Guyana (Olympic qualifiers, October and December 1987).
- The records conflict: Suriname 1–1 Trinidad and Tobago (World Cup qualifier; Elo and RSSSF's Trinidad and Tobago list have 7 November 1976, and 2–2 on 14 November; the archive, RSSSF's Suriname list, 11v11 and wildstat have 14 and 28 November); Suriname 1–0 Trinidad and Tobago (8 April 1938; RSSSF's Trinidad and Tobago list has the April 1938 tournament on other days than the archive's July rows); Costa Rica 3–1 Suriname (CCCF 1960; 17 February in Elo, 24 February in Suriname's list; added on 1 December on the 17th, as RSSSF's match details, Wikipedia and 11v11 have it); Guyana 4–0 Dominican Republic (Olympic qualifier, 31 May 1987; RSSSF's Guyana list has 4–1; added on 1 December: RSSSF's 1988 Olympic qualifying details, Wikipedia and National Football Teams all have 4–0 on 31 May at Bourda); Barbados v Trinidad and Tobago (Olympic qualifiers 1975; RSSSF's match details have them in March, Elo in April and May; on 1 December Wikipedia's page on the qualifying was found to agree with RSSSF, 13, 20 and 27 March, but they stay out in any case, because Trinidad and Tobago's RSSSF list leaves its Olympic matches out); Martinique 4–1 Suriname (Caribbean Cup 1992; Elo 17 June, Suriname's list 21 June; added on 1 December on the 17th, as 11v11 and National Football Teams have it); Trinidad and Tobago v Guyana (June 2008 in Elo; RSSSF and the archive have the same two matches on 8 July and 3 September).
- RSSSF does not list them: Haiti v Curaçao (four matches, April 1947); Curaçao v Guatemala, Honduras and Aruba (1949–53); Suriname v Aruba (1949, 1953, 1963); Aruba v Haiti (1957); Haiti 2–1 Curaçao (1956); Aruba v Curaçao (1960, 1963); Martinique v Curaçao (1964); Curaçao 1–1 Haiti (1979); Curaçao 1–0 Canada (1981); Curaçao 1–0 Trinidad and Tobago (1987); Suriname's friendlies with French Guiana and the USA (1976); Grenada v Guyana (1934, 1937); Guyana 2–0 Barbados (1953); Guinea 1–2 Cuba (14 May 1974); Austria 4–1 Cuba (23 May 2008); St Vincent and the Grenadines 1–0 Guyana (2012; counted since 20 Dec 2026, as FIFA's match record lists it as an International "A" match) and Colombia 7–1 Guyana (2012); Trinidad and Tobago 1–1 Guadeloupe (2014).
- No day is known: French Guiana 1–3 Suriname (1946), Guadeloupe 3–1 Suriname (1958), Jamaica 5–0 Suriname (1961), Trinidad and Tobago 2–0 Guyana (1966), Barbados 1–1 Guyana (1966), Guyana v Trinidad and Tobago (February 1973, twice), Guadeloupe 3–0 Suriname (1974), Suriname v Trinidad and Tobago and Antigua 3–0 Guyana (1984), Guyana 0–2 Barbados (1986), Guadeloupe 2–0 Suriname (1988), Curaçao v Bonaire (November 1965).

**Asia, first part: South and East Asia** (27 November 2026: India, Pakistan, Bangladesh, Nepal, Sri Lanka, Afghanistan, Bhutan, Maldives, Myanmar, China, Japan, South and North Korea, Hong Kong, Macau, Taiwan, Mongolia and Guam; about 190 open matches looked at). RSSSF's lists for India (from the AIFF's A matches), Pakistan, Myanmar (Barrie Courtney), South Korea (from the KFA), Japan (from the JFA, with its 2007 recount) and China, and RSSSF's page on South Korea's tours of 1949–53.

6 added: India 3–0 Ceylon (9 March 1952), India 1–0 Pakistan (23 October 1953, Rangoon) and India 3–1 Pakistan (26 December 1954, Calcutta), all Colombo Cup; Pakistan 1–0 Iran (Olympic qualifier, 1 November 1963); Hong Kong 2–5 and 2–4 South Korea (1 and 9 January 1949), which the KFA counts.

Left out, with the reason:

- **The national list leaves them out**: Japan v Poland, four matches in January 1981 (the JFA counts them; Poland does not, and FIFA does not); South Korea's games at the Jakarta Anniversary Tournament of 1976 and 1978 (not in the KFA's list, though Myanmar's list has the two of 1976), its Merdeka games of 1982 and 1993, Senegal 1–1 South Korea (1982), England 4–1 South Korea (Denver, 1986; the KFA marks it not full), South Korea 3–0 Norway (Malta, 1990; the KFA has Norway 3–2 South Korea on 4 February), South Korea 1–1 UAE (1992; the KFA has 0–0 on 21 October), China 0–3 South Korea (1998; the KFA has 0–0 on 22 November) and United States 1–2 South Korea (2006); South Korea's 1962 tour of South East Asia, which the KFA does not count at all; India's matches with the Soviet Union in India (1955, 1965), Georgia and Armenia (1955), Australia (November 1956), Burma and Hong Kong (1957), Singapore (1967), Taiwan (1975) and Thailand (2001); India at the 2006 AFC Challenge Cup (an under-20 side) and the 2009 SAFF Championship (an under-23 side); Pakistan 1–0 India (3 November 1953), Ceylon 2–2 Pakistan (1956) and Thailand 4–0 Pakistan (2009); Myanmar's games with China (1936), Hong Kong (1950), Yugoslavia (1955–56), Thailand (1958), Malaysia (1959, 1991, 1999), the Soviet Union (1959), Singapore (1992) and Macau (1993); Japan's with Sweden (1962), the Soviet Union (1964–68, 1983), Taiwan (1967), the Philippines (1981), the UAE (1995) and Zimbabwe (2010, behind closed doors).
- **Not national sides**: East Pakistan ("Bangladesh" in Elo) before 1971, against Pakistan, Myanmar and China; China's games with Soviet republic sides (1956, 1959), Bosnia (1956) and Albania (1956); Tibet (1972–2007); Kazakhstan before independence (1990, 1992).
- The records conflict: India v Ceylon (Olympic qualifiers 1963; India's list has 5–3 on 27 November and 7–1 on 7 December, Elo 22 and 29 December with 7–0; settled and added on 1 December: Ceylon 3–5 India on Sunday 22 December in Colombo, as the Sunday Times of Sri Lanka's two-part retrospective and Wikipedia's list of India's hat-tricks have it, and India 7–0 Ceylon on 29 December in Bangalore, as 11v11 and the Indian Express of 30 December 1963 have it); Soviet Union 2–0 India (1971; India's list has 5–0 on 18 September; on 1 December: 11v11 and Wikipedia have only the 5–0, which is already in, so Elo's 2–0 of the 21st stays out); Myanmar 0–5 East Germany (1963; Myanmar's list has 1–5 on 17 December; on 1 December: East Germany's list and RSSSF's page on its 1963 tour count only the 1–5 of 17 December, already in, so Elo's 1–4 and 0–5 of the 19th and 21st stay out); Zanzibar v China (December 1971; China's list has Tanzania 1–1 and 3–4 on 9 and 12 December); Papua New Guinea 1–4 China (Elo 13 September 1985, a copy of the archive's 16 September match).
- Hong Kong, Taiwan and Macau, and South Korea v Taiwan (1960): see "Leftovers" below.

**Asia, second part: South East Asia** (1 December 2026: Malaysia, Singapore, Indonesia, Thailand, the Philippines, South and North Vietnam, Cambodia, Laos and Brunei; about 80 open matches looked at). RSSSF's lists for Malaysia (to 2000), Malaysia v Singapore, Singapore, Indonesia (which marks the matches known not to be full internationals), Thailand (to 2000), the Philippines, Cambodia, South and North Vietnam, Brunei, Yugoslavia, Uzbekistan and Lebanon; New Zealand's numbered list of A matches; Mokhtar Dahari's list of caps; RSSSF's pages on Sweden's tour of Asia in 1962, the Yugoslav sides in Indonesia in 1953 and 1956, the King's Cup of 1980 and the Merdeka Tournament of 2001.

None added. Matches already dealt with in the first part (South Korea's 1962 tour and its Jakarta and Merdeka games, Myanmar's, India's and Pakistan's) and in the Malaysia v Singapore check below are not repeated.

Left out, with the reason:

- **Not national sides**: Indonesia's games with "Young Yugoslavia" (26 August 1953), Yugoslavia B (15 January 1956) and a Bulgaria XI (29 December 1957, 21 January 1959); Dutch East Indies 2–1 Australia XI (19 August 1928; neither association was in FIFA, and RSSSF does not count it); Philippines 0–5 Russia (8 August 1986: the Russian SFSR's side, at the President Aquino Cup); Thailand's under-23 side at the 2001 Merdeka Tournament (Uzbekistan 1–0 Thailand, 22 June); Saigon's and Hong Kong's city sides in 1947 and 1948 (Hong Kong 3–2 "Vietnam", Vietnam v Hong Kong twice and v China twice; South Vietnam's list starts in 1949 and China's has no such match).
- **The national list leaves them out**: Singapore v Malaya in the Sportsman's Trophy, five matches from 1949 to 1956 (not in Malaysia's list, which starts in 1953, Singapore's, or the list for the pair, which starts in 1958); Malaysia v UAE (28 February and 2 March 1985, 4 February 1997; not in Malaysia's list or Mokhtar Dahari's caps); Malaysia 1–1 Uzbekistan (2 December 1992; Malaysia's list has a 1–0 win over the club Pakhtakor Tashkent on 1 December, and Uzbekistan's list has no match between October 1992 and April 1994); Hong Kong at the Merdeka Tournaments of 1957 to 1961 (Malaysia 3–3, 3–0 and 2–1 Hong Kong, Hong Kong 3–1 South Vietnam, Hong Kong 2–2 Indonesia; Hong Kong's list has no match at them, and its 1957 side was a league XI); Czechoslovakia 5–1 Indonesia (1956), Russia 3–1 Indonesia (1962) and Saudi Arabia 2–0 Indonesia (12 October 1980), none in Indonesia's list; Thailand 0–3 New Zealand (21 September 1969; New Zealand's A list goes straight from Singapore on 16 September to Israel on 28 September); South Korea 3–1 Thailand (15 April 1986; the KFA's list has no match that April); Thailand 0–1 Uzbekistan (2 September 2006; Uzbekistan's list has two games with Thailand in 2000–09, both in 2000); Lebanon 3–1 Thailand (8 November 2011, in Qatar; Lebanon's list has no Thailand match that year); Cambodia 0–3 North Korea (28 November 1965; Cambodia's list has Australia two days earlier but no North Korea that month); North Vietnam 1–3 Cambodia (1958, no day; in neither list); Brunei 2–1 Philippines (20 July 1986, Brunei Merdeka Games; in neither list); the Philippines' games with China (1948), Hong Kong (4 April 1953), India (23 May 1958, Tokyo) and Macau (23 February 1980), none in the Philippines' list; Japan's two wins in Manila at the unofficial South East Asian Games of 1956 (no dates; the JFA does not count them).
- **Elo's copy of a match Formline already has, with another date or score**: Hong Kong 1–6 Yugoslavia (3 December 1961) and Indonesia 2–3 Yugoslavia (10 December 1961): Yugoslavia's list has one match in each city, 1–2 on the 2nd and 1–5 on the 7th, both already in; Indonesia 7–1 Thailand (17 January 1962): Indonesia's list has 7–0 on 30 October 1962 in Saigon, already in; Thailand 0–1 Bahrain (13 October 2001): their World Cup qualifiers were the 1–1 draws of 6 September and 16 October, both already in; Cambodia 0–0 Guam (5 April 2006): Formline has Cambodia 3–0 Guam on 6 April, as Cambodia's Wikipedia page does.
- **Abandoned, and not counted by Sweden**: Malaya 0–0 Sweden (18 November 1962), stopped by heavy rain after 17 minutes (RSSSF's page on the Swedish tour). Sweden's 1–0 win four days later is already in.
- The records conflict:
  - Thailand 6–0 Indonesia (King's Cup 1980): both national lists have it, without a day. Elo and RSSSF's tournament page have 15 November, Wikipedia's Thailand page 19 November, and the tournament page calls the losers an "Indonesia XI".
  - Thailand 3–0 Laos (26 December 1989): Thailand's list mentions the Indo-China tournament it won that year but gives no results.
- Indonesia 3–1 Cambodia (1974), Taiwan 3–2 Thailand (1974) and the open rows of Hong Kong, Taiwan and Macau: see "Leftovers" below.

**Asia, third part: West and Central Asia** (1 December 2026: Saudi Arabia, Syria, the UAE, Kuwait, Jordan, Bahrain, Iran, Iraq, Lebanon, Oman, Qatar, Palestine, North and South Yemen, Aden, Kazakhstan, Uzbekistan, Tajikistan, Turkmenistan and Kyrgyzstan; about 145 open matches looked at). RSSSF's lists for the UAE (numbered, by Rashid Ebrahim Alzaabi), Bahrain (numbered, by Majeed Panahi), Iran, Kyrgyzstan and Uzbekistan, Barrie Courtney's lists for Saudi Arabia, Syria, Kuwait, Jordan, Lebanon, Oman, Qatar, Palestine, North and South Yemen and Tunisia, RSSSF's lists for Jordan v Syria and for Lebanon, and its pages on the Arab Games of 1957, the Asian Cup qualifiers of 1992 and the international matches of 1992; North Yemen's Wikipedia results page.

10 added:

| Date | Home | Score | Away | Competition, venue | Records |
|---|---|---|---|---|---|
| 1957-10-22 | Jordan | 1–0 | Saudi Arabia | Arab Games, Beirut | Elo; Jordan's and Saudi Arabia's lists (RSSSF's tournament page has 20 October) |
| 1977-04-08 | Syria | 0–1 | Jordan | friendly, Damascus | Elo; 11v11; RSSSF's Jordan v Syria list (1977, Damascus) |
| 1985-08-05 | Saudi Arabia | 2–0 | Yemen | Arab Games, Rabat | Elo; Saudi Arabia's list; North Yemen's Wikipedia page |
| 1985-08-08 | Saudi Arabia | 1–0 | United Arab Emirates | Arab Games, Morocco | Saudi Arabia's and the UAE's lists (not in Elo) |
| 1985-08-11 | Yemen | 2–1 | United Arab Emirates | Arab Games, Casablanca | Elo; the UAE's list; North Yemen's Wikipedia page |
| 1992-01-29 | United Arab Emirates | 0–2 | Switzerland | friendly, Dubai | Elo; the UAE's list; Alain Geiger's caps; RSSSF's 1992 matches |
| 1992-05-24 | Kuwait | 2–0 | Bahrain | Asian Cup qualifier, Al Ain | Elo; Kuwait's list; RSSSF's 1992 Asian Cup page |
| 1992-05-27 | United Arab Emirates | 3–2 | Kuwait | Asian Cup qualifier, Al Ain | Elo; the UAE's and Kuwait's lists; RSSSF's 1992 Asian Cup page |
| 1992-05-30 | United Arab Emirates | 3–1 | Bahrain | Asian Cup qualifier, Al Ain | Elo; the UAE's list; RSSSF's 1992 Asian Cup page |
| 1997-03-30 | United Arab Emirates | 0–2 | Syria | friendly | Elo; the UAE's list |

Bahrain's list has its two Al Ain qualifiers of 1992 on 9 and 11 August with the same scores; every other record has May.

Left out, with the reason:

- **The archive already has them under another name**: Elo's "Palestine" of 1934–40 is Mandatory Palestine, which the archive files as Israel (Egypt v Palestine and Greece v Palestine, World Cup qualifiers; Palestine 5–1 Lebanon, 1940).
- **Not national sides**: Russia 1–0 Iran (2 August 1964: the Russian SFSR, in Iran's list); Iraq 2–0 Georgia (1968, a Soviet republic); Iraq 0–1 Egypt (1969, Iraq's military team, as in the Africa section) and Egypt 0–0 Kuwait (1985, Kuwait Sport Club); Iran's "Turkey XI" friendlies of 1965 and Iran 2–1 Turkey (Iran's list has only a 0–0 RCD Cup match in March 1966); Algeria 1–0 Iran (1981; Iran's list says probably military sides); Algeria's "XI" at the Arab Games of 1985 and the Arab Cup of 1988 (Saudi Arabia 3–1 and Yemen 1–3 Algeria; Algeria 1–1 Syria, 0–0 Bahrain and 1–0 Kuwait); Egypt 0–0 Saudi Arabia at the 1988 Arab Cup (Egypt's list: Saudi Arabia's youth side); the UAE's under-21 and Kuwait's B side at the Arab Games of 1997 (UAE 2–1 Mauritania, Kuwait 1–0 UAE); Qatar's Olympic side at the Arab Games of 1999 (Palestine 1–0 Qatar); Morocco's under-23 side at the 2002 Arab Cup (Saudi Arabia 2–0 Morocco); Cameroon's B side at the LG Cups of 2003 (Cameroon 2–1 and 1–4 Iran); the West Asian Games of 2005 (Iran's list has none of them); UAE 1–2 Tunisia (27 December 1981; the UAE counts it, but Tunisia's list says it played the UAE's under-20 side); Aden, Oman and Palestine at the Arab Games of 1965 (no federation in FIFA; no days given).
- **The national list leaves them out**: Poland 3–2 Iran and the Soviet Union 2–1 Iran at the 1976 Olympics (Iran's own results pages leave its Olympic side out, as with Iran 1–0 Cuba); Lebanon 0–0 Norway (1997); Bahrain v Kuwait (1969, twice; Bahrain's list has no match that year); Bahrain 1–1 Syria (1979) and Bahrain v Syria twice (March 1987), Iraq 3–1 Bahrain (1985) and Syria 2–1 Bahrain (1996), none in Bahrain's list; Syria 2–1 Yemen (24 June 1988; North Yemen's page has Yemen 0–2 Jordan on the 20th and nothing else that month); Syria 2–0 South Yemen (1984) and South Yemen 1–0 Ethiopia (1983), neither in South Yemen's list; Saudi Arabia v Syria (March 1985, twice), Saudi Arabia 0–0 Honduras (1982), Saudi Arabia v Jordan (March 1970, twice), Saudi Arabia 1–2 Tunisia (1987) and Saudi Arabia 1–1 UAE (Arab Games 1999), none in Saudi Arabia's list (nor, for the last, the UAE's); the UAE's games with Malaysia (1985, 1997), Mexico (1985), Bulgaria (22 December 1988), and Japan (1995), none in the UAE's list; Kuwait 1–2 East Germany (1984); Bahrain 1–0 Tunisia (Tunisia's list has nothing that February but the Malta tournament); Palestine 2–1 Syria (13 April 2004, Egypt), in neither list; Lebanon 1–1 Sudan (1964); Lebanon 4–3 Aden (1965).
- **Abandoned and replayed, score at the stop on one record only**: Kyrgyzstan 1–0 Macau (AFC Challenge Cup, 4 April 2006). Kyrgyzstan's list and a Dawn report say it was stopped by rain and replayed on the 7th (Kyrgyzstan 2–0, already in); only Elo gives the score when it stopped.
- **Elo's copy of a match Formline already has, with another date or score**: Greece 2–0 Syria (27 November 1949; Syria's list has only the 8–0 of the 25th); Iraq 0–2 East Germany (1969) and Iraq 1–1 East Germany (1982), two days from the archive's matches with other scores; Iraq 4–0 Oman (20 March 1986; Oman's list has 4–0 in Iraq on the 17th); Oman 0–0 Syria (30 June 1998; Oman's list has only Oman 1–2 Syria on 2 July, already in); Saudi Arabia 2–1 Belarus (2009; the archive has 1–1 the next day); China 1–0 Kazakhstan (2007; the archive has 2–1 two days before); Syria 3–1 Tajikistan (2004 World Cup qualifier; Syria's list has 2–1 on 9 June, the archive 2–1 on 10 June).
- The records conflict:
  - Arab Games 1957, group 2 in Beirut (Jordan, Lebanon, Saudi Arabia, Syria): looked at again on 1 December. The records give three schedules, each consistent in itself:

    | | 18 October | 20 October | 22 October | 24 October |
    |---|---|---|---|---|
    | RSSSF's tournament page (Lebanon's list mostly agrees) | Saudi Arabia 1–1 Lebanon, Syria 4–0 Jordan | Jordan 1–0 Saudi Arabia, Syria 1–1 Lebanon | Saudi Arabia 3–1 Syria, Lebanon 6–0 Jordan | (Lebanon's list puts its semi-final with Tunisia here) |
    | Courtney's lists for Syria, Jordan and Saudi Arabia | | Saudi Arabia 3–1 Syria, Jordan 3–6 Lebanon | Syria 1–1 Lebanon, Jordan 1–0 Saudi Arabia | Syria 6–0 Jordan, Saudi Arabia 1–1 Lebanon |
    | World Football Elo Ratings | | Syria 6–1 Jordan, Lebanon 1–1 Saudi Arabia | Jordan v Saudi Arabia, Lebanon v Syria | Lebanon 6–3 Jordan, Saudi Arabia 3–1 Syria |

    None can be preferred, so nothing more is added and the rows already in stay as they are: Syria 4–0 Jordan on 18 October (RSSSF's tournament page, which names the scorers, and RSSSF's Jordan v Syria list, which also has a 6–1 friendly in Damascus that year with no day) and Jordan 1–0 Saudi Arabia on 22 October (Elo and the Jordan and Saudi lists). Still open: Syria's and Jordan's own lists both give Syria 6–0 Jordan on 24 October, not 4–0; Wikipedia's page on the 1957 Arab Games has 6–1 on 18 October, with three Syrian scorers named (looked at on 1 December). Each score has one or two records and the day two against two, so the row stays as it is. The Jordan v Saudi Arabia row's tournament was corrected from "Arab Games" to "Pan Arab Games", the name the site weights as a multi-sport games, on 1 December. On 8 December, under the "Date unconfirmed" rule (the records agree on the score and each day is within two of the next), Lebanon 1–1 Syria is counted on 22 October (Courtney's lists and Elo) and Saudi Arabia 3–1 Syria on 24 October (Elo; the one day neither side has another match in the data), each with all the days in its note. Lebanon v Jordan stays shown but not counted: the two records with 6–3 are four days apart (20 and 24 October), and RSSSF's 22 October has 6–0.
  - Arab Cup 1964: Iraq 3–1 Jordan (Elo 16 November, Jordan's list the 18th): added on 1 December on the 18th, the day RSSSF's tournament details (with the scorers) and Wikipedia's page on the Cup also give.
  - Lebanon 1–0 Iraq (Olympic qualifier 1971: Elo 2 June, Lebanon's list 20 June): added on 1 December on 20 June in Beirut, as Wikipedia's Lebanon results page has it (scorer Torikian). The play-off in Istanbul (Iraq 2–1, 19 September in Lebanon's list) is in no second record and stays out.
  - Saudi Arabia v Morocco (1976), Kuwait 3–3 Morocco (1982), as in the Africa section. The 1988 Arab Cup matches (Saudi Arabia 1–1 Tunisia, Iraq v Saudi Arabia, Bahrain v Kuwait, Lebanon v Kuwait) are out for another reason, found on 1 December: Wikipedia's page on the Cup says Saudi Arabia and Kuwait sent their Olympic sides (Saudi Arabia's A team was in Australia), and National Football Teams lists them as Kuwait (Olympic).
  - Syria 3–2 Jordan (Elo 25 November 1988; RSSSF's Jordan v Syria list puts the 3–2 in 1989; Jordan's Wikipedia page has 1–0 that day); Syria 2–3 and Jordan 2–2 Syria (Elo 29 March and 20 April 1993: the pair's list has both in 1993 without a day; Jordan's list does not have them); Saudi Arabia 0–0 Syria (Elo 6 March 1993, Saudi Arabia's list 6 April). Looked at again on 1 December: RSSSF's Syria list has none of these (its 1988 has no match with Jordan, its 1993 only the 1–1 in Jordan on 2 March, which is already in, and no Saudi Arabia), so Syria's side does not count them and all four stay out for good.
  - UAE 1–3 Bulgaria (Elo 26 January 1988; the UAE's list has 2–3 and 0–3 on the 21st and 23rd; added on 1 December: National Football Teams has 1–3 on the 26th at the Al-Maktoum Stadium, 11v11 and RSSSF's 1988 match list have 1–3 in Dubai on the 25th or 27th; the UAE list's 2–3 on the 21st looks like Qatar 2–3 Bulgaria of that day); Saudi Arabia 1–2 Turkmenistan (30 January 2005: Saudi Arabia's list has it a day after the 1–0 already in, Turkmenistan's page only the 1–0; added on 1 December, since RSSSF's Turkmenistan list has both games too); Afghanistan 1–0 Iran (24 August 1941: Iran's list has 0–1, or 0–0, that day; Iran's page 0–0 on the 25th; settled and added on 1 December as Afghanistan 0–0 Iran on 24 August in Kabul: RSSSF's page on the 1941 Independence Festival has the 24th at the Ghazi Stadium, with 1–0 or 0–0 and a note that a disputed late penalty may have been set aside; Wikipedia's Afghanistan results have 0–0 on the 24th; Iran's official list has 0–0, dated the 25th); Syria 1–1 Egypt (July 1995; RSSSF, not a full international); Saudi Arabia 0–1 Lithuania (1999; asterisked in Saudi Arabia's list); Lebanon 0–0 Egypt (Mediterranean Games 1963) and Egypt 3–0 Syria (1955), as in the Africa section; Syria 0–0 Lebanon (14 August 2003; Lebanon's list has Lebanon 1–0 on the 22nd; so do Syria's list, 11v11 and National Football Teams, and that match is already in, so Elo's 0–0 stays out).
  - Libya 2–0 UAE (Arab Games 2007) and Qatar 5–2 Libya (2008): the UAE's list ends in 2001 and Libya's marks the 2008 match as doubtful; no second record for either.
- No day in any record: Syria v Jordan of 1974, 1992, 1995 (twice) and 1997 (twice), whose scores RSSSF's Jordan v Syria list confirms by year; Kuwait's friendlies with Morocco (1973), China, Japan and Libya (1974), whose scores Kuwait's list confirms without days; Morocco 1–0 Syria (1959); Kuwait 3–1 and Syria 1–2 Russia (1970); Saudi Arabia 1–1 Cameroon (1983) and 1–0 Zambia (1986); Sudan 4–2 Palestine (1970); North Korea 3–1 Kazakhstan (1992).
- Kazakhstan's games before independence (Myanmar, January 1990) stay out, as in the first part.

**Europe** (1 December 2026: about 204 open matches looked at). RSSSF's national lists for Spain, Belgium, Czechoslovakia, Romania, Yugoslavia, Greece, Hungary, Bulgaria, Poland, Norway, Finland, Iceland, Sweden, Denmark, Israel, Cyprus, the Netherlands, Austria, Switzerland, the Soviet Union and Saarland, and its Greece v Romania list; Spain's federation (RFEF); the FAI's 2024 decision on its 1924 matches and US Soccer's record of its matches with Ireland; UEFA and Wikipedia for Georgia v Russia 2002.

14 added (one of them abandoned):

| Date | Home | Score | Away | Competition, venue | Records |
|---|---|---|---|---|---|
| 1921-10-09 | Spain | 2–0 | Belgium | friendly, Bilbao | Elo (7 October); Belgium's list (match 57); Spain's list and the RFEF |
| 1924-06-14 | Republic of Ireland | 3–1 | United States | friendly, Dalymount Park, Dublin | Elo; the FAI (official since 2024); US Soccer (16 June, as Wikipedia) |
| 1933-06-06 | Romania | 1–0 | Greece | Balkan Cup, Bucharest | Elo; Romania's list (match 43); RSSSF's Greece v Romania list (match 4); Wikipedia's Greece page has 8 June |
| 1936-04-24 | Czechoslovakia | 1–0 | Spain | friendly, Prague | Elo; Spain's list (match 56) and the RFEF; Czechoslovakia's list (match 103) and Wikipedia have 26 April |
| 1937-09-08 | Yugoslavia | 2–1 | Romania | King Carol Cup, Belgrade | Elo; Romania's list (match 71); Yugoslavia's list (match 88) has 6 September |
| 1971-03-02 | Israel | 2–1 | Sweden | friendly, Tel Aviv | Elo; Israel's official list (match 120); Sweden's list |
| 1972-09-10 | Poland | 2–1 | Hungary | Olympic final, Munich | Elo; Poland's list (match 252); Hungary's list, counted as official |
| 1975-05-07 | Hungary | 2–0 | Bulgaria | Olympic qualifier | Elo; both national lists, counted as official |
| 1975-06-07 | Bulgaria | 4–0 | Hungary | Olympic qualifier | Elo; both national lists, counted as official |
| 1975-06-18 | Norway | 1–1 | Finland | Olympic qualifier, Stavanger | Elo; Norway's list; Finland's list (main section) |
| 1975-07-07 | Iceland | 1–1 | Norway | Olympic qualifier, Reykjavík | Elo; Iceland's list (match 85); Norway's list |
| 1975-07-17 | Norway | 3–2 | Iceland | Olympic qualifier, Bergen | Elo; Iceland's list (match 86); Norway's list |
| 1984-09-06 | Portugal | 1–0 | Bulgaria | friendly, Lisbon | Elo; Portugal's Wikipedia page; wildstat; Bulgaria's list and 11v11 have 5 September |
| 2002-10-12 | Georgia | 0–0 | Russia | Euro qualifier, Tbilisi | Elo; UEFA; Wikipedia. Abandoned at half-time (floodlights failed), replayed 30 April 2003 (already in); shown as abandoned, never rated |

Left out, with the reason:

- **Not national sides**: the Transcaucasian Cup of 1926–35 (Georgia, Azerbaijan and Armenia as Soviet republics); England's FA tour of Australia (1925) and England's amateur matches (1908, 1909 v Belgium, 1914 v Sweden, 1920); Montenegro, Serbia, Slovenia and Bosnia before independence, Kosovo 1993, Monaco and the Faroe Islands v Iceland 1930; Germany v Switzerland 1953 and 1958 and Luxembourg v Switzerland 1967 (a Swiss unofficial XI); Brazil 1–1 Croatia (1996, Brazil's Olympic side); Sweden 1–1 Brazil (1988, not in Sweden's list; Brazil's Olympic side).
- **Wartime and unofficial internationals**: the Victory internationals of 1919 and 1946 (England, Scotland, Wales, Ireland and Northern Ireland), the 1935 Jubilee match and the 1946 Bolton disaster fund match; Netherlands v Belgium (1926, 1929, 1930, 1932 twice, 1939) and Belgium v Sweden (1924), unofficial for both; Belgium's First World War matches; Romania 2–4 France (1930); France 8–1 Guatemala and Italy 4–0 Guatemala (1986 World Cup warm-ups, unofficial for France and Italy); Israel v Cyprus (July 1949, inter-city games in Israel's list); Israel 1–0 Austria (1981).
- **Olympic matches one side's association does not count**: Poland v the Soviet Union (1967 qualifier, 1972 Olympics) and East Germany v the Soviet Union (1976), which the Soviet list leaves unnumbered since FIFA removed them in 1999; East Germany's Olympic matches with Poland (1972, 1976) and Czechoslovakia (1975–76 qualifiers), which the DFB removed after the same decision; Bulgaria v Poland (1972 qualifier), official for Poland only.
- **The national list leaves them out**: the Soviet Union v Turkey (1931–35) and Ukraine v Turkey; the Soviet Union's matches with East Germany (1958, 1960), Australia (1956), Yugoslavia (1966), Mexico (1967), Poland (1952, 1969–70) and Switzerland (1970); Poland's other open rows (Sweden 1924, Turkey 1925, Bulgaria and Slovakia 1947, East Germany 1951, Bulgaria 1961 and 1965, Brazil 1996); Bulgaria v Romania (1971, 1978, 1979), Greece (1964), the Netherlands (1958), Yugoslavia (1937), Brazil (1970) and Uruguay (1986); the Netherlands' other open rows (United States 1928, Hungary 1933, 1935 and 1936, Yugoslavia 1939, Finland 1951, France 1953, Bulgaria 1958, Saarland 1958–61, Romania 1961, Luxembourg 1965); Switzerland 5–2 Belgium (1926), Belgium v Luxembourg (1934, 1968) and Belgium v the United States (1973); Austria's open rows (1926–27, 1938, 1939, 1961, 1965, 1968, 1981); Czechoslovakia v Germany (1939), Yugoslavia 1–3 Czechoslovakia (1938) and Uruguay v Czechoslovakia (1962); Turkey v Romania (1926), Greece v Turkey (1948, 1952) and Israel v Turkey (1950); Germany v Saarland (1951, 1952, 1956: not among Saarland's 19 matches); Italy 5–1 Switzerland (1950) and Switzerland 1–0 Canada (1986); Hungary's matches with West Germany (1966), Italy (1962), Switzerland (1962) and Finland (1958); Israel v Yugoslavia (1949) and North Macedonia v Israel (1949); Paraguay 2–1 Denmark (1986, not in Denmark's list); Cyprus 1–2 Greece (January 1971, in neither list); France 8–0 Greece (1920, not among France's matches at the Antwerp Olympics).
- **Elo's copy of a match Formline already has**: Norway 2–1 Russia (1914; the archive has the official 1–1 of 12 July); Czechoslovakia 4–0 Belgium (1927, in the archive on the 26th); Norway 2–4 Sweden (1970, added on 22 November); Sweden 7–1 Poland (1924; the archive has 5–1 on 18 May).
- **No record at all**: Northern Ireland 6–6 Scotland (1986).
- **Played, then struck from the record by both associations**: Scotland 1–1 England (5 April 1902, the first Ibrox disaster). Both associations expunged it and had it replayed in Birmingham on 3 May (2–2, already in). Formline counts an annulled match as played only when the associations still list it; neither lists this one.

**The Americas, first part: South, Central and North America** (1 December 2026: Argentina, Brazil, Uruguay, Chile, Colombia, Venezuela, Costa Rica, Guatemala, El Salvador, Honduras, Panama, Nicaragua, Mexico, the United States, Canada and Haiti; about 120 open matches looked at). RSSSF's national lists for Uruguay, Argentina, Costa Rica, Venezuela, Colombia, Guatemala, El Salvador, Honduras, Panama, Mexico, the United States, Canada, Haiti and Czechoslovakia, its lists for Argentina v Uruguay and Argentina v Brazil, Brazil's match-by-match archive (with its class of each match), and its pages on the Copa Raúl Colombo and the 2014 Copa Centroamericana. The Caribbean islands (Jamaica, the Dominican Republic, Puerto Rico, Bermuda, the Bahamas, Barbados and the Windward and Leeward Islands, Martinique and Guadeloupe) follow in the second part.

11 added:

| Date | Home | Score | Away | Competition, venue | Records |
|---|---|---|---|---|---|
| 1948-03-01 | Costa Rica | 7–0 | Panama | CCCF Championship, Guatemala City | Elo; Costa Rica's list (match 42); Panama's list (2 March) |
| 1951-03-05 | Costa Rica | 3–1 | Venezuela | Pan American Games, Buenos Aires | Elo; Costa Rica's list (match 55); Venezuela's list (match 17) |
| 1960-03-19 | Costa Rica | 0–3 | Mexico | Pan American Championship, San José | Elo; Mexico's list (official match 60); Costa Rica's list (match 94); Wikipedia's Mexico page has 20 March |
| 1961-03-14 | Costa Rica | 4–2 | Guatemala | CCCF Championship, San José | Elo; Costa Rica's list (match 103); Guatemala's list |
| 1980-07-01 | Venezuela | 2–0 | Costa Rica | friendly, Mérida | Elo; Venezuela's list (match 61); Costa Rica's list (match 201) |
| 1980-07-05 | Venezuela | 1–1 | Costa Rica | friendly, Valera | Elo; Venezuela's list (match 62); Costa Rica's list (match 202) |
| 1991-05-14 | Costa Rica | 0–1 | Uruguay | friendly, San José | Elo; Uruguay's list (match 562); Costa Rica's list (match 269); 11v11 |
| 1996-10-02 | Venezuela | 2–0 | Costa Rica | friendly, Barinas | Elo; Venezuela's list (match 134); Costa Rica's list (match 333) |
| 2014-09-03 | El Salvador | 1–2 | Guatemala | Copa Centroamericana, Washington | Elo (with Guatemala as home side); RSSSF's and Wikipedia's tournament pages |
| 2014-09-10 | Panama | 2–0 | Nicaragua | Copa Centroamericana, Houston | Elo; RSSSF's and Wikipedia's tournament pages |
| 2014-09-13 | El Salvador | 0–1 | Panama | Copa Centroamericana third-place match, Los Angeles | Elo; RSSSF's and Wikipedia's tournament pages; 11v11 |

Left out, with the reason:

- **Rival associations' sides**: Argentina v Uruguay of January 1922 to May 1925 (eight matches), which RSSSF's list for the pair gives no official number, marking one or both teams as the dissident side of the 1919–26 Argentine and 1922–25 Uruguayan splits; Uruguay v Chile (25 November 1923, 12 October 1924) and Argentina v Chile (25 September and 2 October 1921, 2 December 1923), which the Uruguayan and Argentine lists leave out for the same years.
- **Not national sides**: Brazil 1–2 Argentina (5 December 1956, the Copa Raúl Colombo: Brazil was the Rio de Janeiro league's side); Mexico 1–0 "Russia" (1 June 1967: Mexico's list names a Russian Federation XI) and United Arab Emirates 2–2 Mexico (22 October 1985: a Sharjah XI); El Salvador v Costa Rica (29 July and 5 August 1941), which Costa Rica's list says were played by a Gimnástica–Orión combined side (counted since 20 Dec 2026, as FIFA's match record lists both as International "A" matches); Chile 2–0 New Zealand (9 June 2010), a warm-up of three 30-minute periods.
- **Olympic and Pan American matches one side does not count**: Costa Rica's list counts its Olympic qualifiers; Guatemala's, El Salvador's, Panama's and Honduras's lists count none, so Costa Rica's Olympic qualifiers with Guatemala (1968, 1975, 1979, 1983), El Salvador (1975) and Panama (1979) stay out, as do Guatemala's with Bermuda (1967–68), Panama (1971), Jamaica (1972), Honduras (1975) and El Salvador (1979, 1983), El Salvador's with Barbados (1971) and Nicaragua (1975), and Panama v El Salvador (1987). Mexico's list marks its 1987 Pan American and Olympic qualifiers with Bahamas and Bermuda "non A"; its 1988 qualifiers with Guatemala are missing from Guatemala's list. The United States' list counts its 1987–88 Olympic qualifiers and Pan American Games matches with Canada and El Salvador; Canada's and El Salvador's lists do not. Haiti's list has no Olympic qualifier, so its matches with the Dominican Republic (1967, 1979) and Costa Rica (1967) stay out. Canada's Francophone Games matches of 1989 are not in Canada's list. Bolivarian Games 1965: Panama v Venezuela, in neither list.
- **The national list leaves them out**: Argentina v Uruguay of 1943–48 (eight matches, none in RSSSF's list for the pair or Argentina's list); Argentina 3–1 Brazil (Elo 6 October 1920; RSSSF's list for the pair has it on 12 October without an official number); Uruguay 3–1 Czechoslovakia (19 June 1962, in Uruguay's list as match 310 but not in Czechoslovakia's); Chile 2–1 Uruguay (1980), Bulgaria 4–1 Uruguay (1986) and Uruguay 4–0 Cameroon (2003), not in Uruguay's list; Brazil 2–2 Romania (1995), official for Brazil, unofficial for Romania; Brazil 3–1 Poland (1996), which RSSSF's list of 1996 matches calls not a full international; Haiti v Colombia (June 1971), not in Colombia's list; Haiti v Mexico (18 and 21 April 1971), in Haiti's list but not Mexico's; El Salvador 0–1 United States (22 September 1977), in the United States' list but not El Salvador's; Guatemala 9–0 Honduras (1921), which Honduras's list marks not a full international; Mexico 2–1 Honduras (1935) and Saudi Arabia 0–0 Honduras (1982), not in Honduras's list; Panama's matches with Taiwan (1975), Guinea-Bissau (1977), El Salvador (April 1979) and Costa Rica (June 1977, March 1979), not in Panama's list; El Salvador 1–1 Guatemala (1973; counted since 20 Dec 2026, as FIFA's match record lists it as an International "A" match); Haiti 3–0 Canada (1976) and Switzerland 1–0 Canada (1986), in neither list; the United States' matches with the Netherlands (1928), South Korea and China (1948), Bermuda (1965), Belgium (1973) and South Korea (2006), not in the United States' list.
- **Elo's copy of a match Formline already has**: Guatemala 0–1 Honduras (Elo 14 March 1950; the archive has it on 6 March); Morocco 0–1 Uruguay (1964); El Salvador 2–1 Panama (Elo 29 May 1985; El Salvador's list has 2–1 on 29 May 1984, already in). El Salvador 0–0 Panama (27 May 1984) is in neither list.

**The Americas, second part: the Caribbean islands** (1 December 2026: Jamaica, the Dominican Republic, Puerto Rico, Bermuda, the Bahamas, Barbados, Grenada, St Lucia, St Vincent and the Grenadines, Dominica, Antigua and Barbuda, St Kitts and Nevis, Montserrat, the British Virgin Islands, Sint Maarten, Martinique and Guadeloupe; about 95 open matches looked at). RSSSF's national lists for each of them (most by Barrie Courtney; a match marked "*" is one the list does not count), its list of Guadeloupe v Martinique matches, and Wikipedia's pages on the 2008 and 2014 Caribbean Cup qualifiers.

23 added:

| Date | Home | Score | Away | Competition, venue | Records |
|---|---|---|---|---|---|
| 1950-02-01 | Antigua and Barbuda | 2–0 | Montserrat | Leeward Islands Tournament, St Kitts | Elo; both national lists |
| 1950-02-03 | St Kitts and Nevis | 1–1 | Antigua and Barbuda | same | Elo; both national lists |
| 1950-02-04 | St Kitts and Nevis | 3–1 | Montserrat | same | Elo; both national lists |
| 1952-02-08 | Montserrat | 3–2 | St Kitts and Nevis | Leeward Islands Tournament, Antigua | Elo; both national lists |
| 1973-12-16 | Venezuela | 1–0 | Dominican Republic | friendly, Caracas | Elo; both national lists |
| 1979-07-04 | Puerto Rico | 1–0 | Dominican Republic | Pan American Games, San Juan | Elo; Puerto Rico's list; the Dominican list (6 July) |
| 1979-07-12 | Puerto Rico | 0–4 | Costa Rica | Pan American Games, San Juan | Elo; both national lists |
| 1988-11-20 | Antigua and Barbuda | 2–0 | St Lucia | OECS final | Elo; both national lists |
| 1992-03-01 | St Lucia | 0–2 | Guadeloupe | Caribbean Cup qualifier | Elo; both national lists |
| 1992-03-06 | Grenada | 0–0 | St Vincent and the Grenadines | Caribbean Cup qualifier, Barbados | Elo; both national lists |
| 1993-04-27 | Grenada | 1–1 | St Vincent and the Grenadines | Caribbean Cup qualifier | Elo; both national lists |
| 1994-03-08 | St Vincent and the Grenadines | 0–2 | Guadeloupe | Caribbean Cup qualifier | Elo; both national lists |
| 1997-07-01 | Grenada | 3–2 | St Lucia | friendly | Elo; Grenada's list; St Lucia's list (July 1997, no day) |
| 2001-03-16 | Grenada | 1–1 | St Vincent and the Grenadines | Windward Islands Tournament | Elo; both national lists |
| 2001-03-18 | Grenada | 2–0 | St Vincent and the Grenadines | Windward Islands Tournament final | Elo; both national lists |
| 2004-11-13 | St Vincent and the Grenadines | 6–2 | Grenada | friendly | Elo; both national lists |
| 2004-11-20 | Grenada | 3–2 | St Vincent and the Grenadines | friendly | Elo; both national lists |
| 2006-11-01 | St Vincent and the Grenadines | 4–1 | Grenada | independence day cup | Elo; both national lists |
| 2008-09-15 | Martinique | 3–0 | St Vincent and the Grenadines | Caribbean Cup qualifier, Fort-de-France | Elo; St Vincent's list; Wikipedia (Martinique's list ends in 2004) |
| 2010-09-17 | St Vincent and the Grenadines | 0–1 | Grenada | friendly | Elo; both national lists |
| 2010-09-19 | St Vincent and the Grenadines | 0–0 | Grenada | friendly | Elo; both national lists |
| 2014-04-19 | Guadeloupe | 0–1 | Martinique | friendly, Les Abymes | Elo; RSSSF's Guadeloupe v Martinique list (match 62) |
| 2014-10-10 | Guadeloupe | 1–2 | Martinique | Caribbean Cup qualifier, Les Abymes | Elo; RSSSF's Guadeloupe v Martinique list (match 63); Wikipedia's group table, which it completes |

Left out, with the reason:

- **No day in any record**: Martinique v St Lucia (1936, twice), Guadeloupe v Martinique (1954, 1961, 1965, 1977, 1979), the 1965 Martinique tournament with Puerto Rico, Bermuda 1–1 Jamaica (1971: both lists have it, without a day), Martinique v French Guiana (1973), Martinique and Puerto Rico (1977), Antigua v St Kitts (1985), the Windward Islands Tournament of November 1988 (three matches), Saint Martin v Sint Eustatius (2004).
- **Not national sides or not members**: Sint Eustatius (Sint Maarten 2–2 and Anguilla 0–2, 2004).
- **Olympic and Pan American qualifiers the islands' lists leave out**: Jamaica v the Dominican Republic (1975), Barbados v Antigua (1983), Bermuda v Bahamas (1983), Antigua v the Dominican Republic (1987).
- **One list only**: Bermuda v Canada (18 and 24 April 1987, Canada's list; not Bermuda's); Costa Rica 3–1 Bermuda (1979 Pan American Games, Costa Rica's list); the Dominican Republic 2–0 Bahamas and 1–3 Panama (1974 Central American and Caribbean Games, the Dominican list; the Bahamas list has nothing between 1971 and 1999); Barbados 2–0 Puerto Rico (1974, Puerto Rico's list); Grenada 0–0 St Lucia (1965, Grenada's list; St Lucia's has a match the day before with no score); Dominica v Sint Maarten (1968, three matches: Dominica's list; Sint Maarten's begins in 1992); Dominica 4–1 British Virgin Islands (2002, Dominica's list).
- **In neither national list**: Jamaica 8–1 Bahamas (1965), Barbados v St Lucia (1962), Barbados v Grenada (1971), Barbados and Nicaragua (1974), Bermuda v Bahamas (1974), Barbados v St Vincent (1977, 1980), St Vincent v St Lucia (1981, three), Martinique v St Lucia (1981), St Lucia, Dominica, Grenada and St Vincent at the Windward Islands Tournament of 1987, Antigua v St Lucia (1987 and 27 November 1988), the Leeward Islands matches of 1951 and 1990, Antigua's matches with the British Virgin Islands and St Kitts (1997–99), St Vincent 2–3 Grenada (1949).
- **Elo's copy of a match Formline already has**: St Kitts 4–1 Puerto Rico (Elo 6 May 2001; the archive has 5 May).

**Oceania** (1 December 2026: Australia, New Zealand, Fiji, New Caledonia, Tahiti, Papua New Guinea, Vanuatu, the Solomon Islands and Guam; 36 open matches looked at). RSSSF's New Zealand list (full internationals numbered in parentheses), its pages on Australia's 1933 tour of New Caledonia and Fiji's 1968 tour, and Wikipedia's lists of Australia's unofficial matches and of New Caledonia's and Papua New Guinea's results. None added.

Left out, with the reason:

- **Unofficial for Australia**: Dutch East Indies 2–1 Australia (Surabaya, 19 August 1928); New Caledonia v Australia (15, 20 and 27 August and 9 September 1933); Australia's matches with the Soviet Union, India and Yugoslavia in Melbourne in November 1956, before the Olympics. All are on Wikipedia's list of Australia's unofficial matches.
- **England's FA touring side**: Australia v England (five matches, June and July 1925), out by rule.
- **Not numbered by New Zealand**: Hong Kong XI 3–1 New Zealand (14 March 1964) and Thailand XI 0–3 New Zealand (21 September 1969), tour games against selections; New Zealand v Tahiti (7 and 9 February 2007), not in New Zealand's list. Chile 2–0 New Zealand (2010) is set out in the Americas section.
- **One list or none**: New Caledonia 5–2 Fiji (4 September 1968: not in New Caledonia's list, and RSSSF says the home side may have been Nouméa); Australia 6–1 Papua New Guinea (5 February 1976), in neither country's list.
- **No day in any record**: Tahiti v New Caledonia (1955), New Hebrides v New Caledonia (1971, three), Fiji v New Caledonia (1979, two; 1996, three), Fiji v the Solomon Islands (March 1987, two), Guam 5–0 Micronesia (June 1999).
- **Elo's copy of a match Formline already has**: Papua New Guinea 1–4 China (Elo 13 September 1985; the archive has it on the 16th); Cambodia 0–0 Guam (Elo 5 April 2006; the archive has Cambodia 3–0 Guam on the 6th).

**Hand-added 1976 Olympic matches rechecked** (1 December 2026). Three matches of the 1976 Olympic tournament had been added to `build/store/manual-men.csv` on World Football Elo Ratings and one Wikipedia page. Checked against the national lists, two are taken out:

- Soviet Union 3–0 North Korea (Ottawa, 23 July 1976): RSSSF's Soviet list has it among the 16 Olympic matches it leaves unnumbered after FIFA's 1999 decision.
- Guatemala 0–0 Israel (19 July 1976): not in RSSSF's Guatemala list, which has no Olympic match of that tournament.

Poland 5–0 North Korea (Montreal, 25 July 1976) stays. RSSSF's records of Antoni Szymanowski's and Andrzej Szarmach's caps say Poland's Olympic matches are official for the Polish FA, though not for FIFA, and Wikipedia's North Korea results list has it.

**Leftovers from the country-by-country check** (1 December 2026). Matches set aside in the regional parts above because the records disagreed or a list had not been read yet. Sources: RSSSF's lists for Hong Kong, Taiwan, Macau, Japan (from the JFA), China, Thailand, Indonesia and the Philippines; the KFA's list; RSSSF's pages on the Asian Cup qualifiers of 1960 and 1968, the 1960 Olympic qualifiers, the 1974 Vietnam Independence Cup and the 1978 Lunar New Year Cup; Wikipedia; 11v11.

4 added:

| Date | Home | Score | Away | Match | Records |
|---|---|---|---|---|---|
| 1959-04-03 | Taiwan | 7–4 | Hong Kong | Asian Cup qualifier, Manila | Elo; RSSSF's 1960 Asian Cup qualifying page; Wikipedia. Hong Kong's and Taiwan's own lists both count it but date it 18 April 1960; the other two games of the group (29 and 31 March 1959) were already in |
| 1960-04-30 | South Korea | 0–1 | Taiwan | Olympic qualifier, Taipei | Elo; RSSSF's 1960 Olympic qualifying page; Wikipedia. Taiwan's list ("1-0 abd") and the KFA's ("awarded") have it on 1 May. Abandoned in the 23rd minute after Korean players attacked the referee, John Petrie, and awarded 2–0 to Taiwan: shown and marked, never rated |
| 1967-08-01 | Taiwan | 9–0 | Philippines | Asian Cup qualifier, Taipei | Taiwan's and the Philippines' lists; RSSSF's 1968 Asian Cup qualifying page (Elo has 28 July) |
| 1974-11-10 | Taiwan | 3–2 | Thailand | Vietnam Independence Cup, third place, Saigon | Taiwan's and Thailand's lists; RSSSF's tournament page; Elo |

Left out, with the reason:

- **Not the national side**: Indonesia at the 1974 Vietnam Independence Cup (Indonesia 3–1 Cambodia, 2 November, and its semi-final and final) was the club Persipura, and its King's Cup side a month later the club PSM. Indonesia's and Cambodia's lists count the 3–1, but the side was not the national team.
- **The national list leaves them out**: Taiwan 2–2 Japan (29 July 1967, Asian Cup qualifier in Taipei): RSSSF's 1968 qualifying page and Taiwan's list have it, but the JFA's list has no Japan match in 1967 before the Olympic qualifiers in Tokyo from 27 September. The archive itself has two of Japan's games in that group (2–1 South Korea on 1 August and 2–0 Philippines on 3 August); they were there before this check and are left as they are. Hong Kong 1–4 China (7 February 1978, Lunar New Year Cup): in Hong Kong's list and 11v11, but not in China's list, whose only match in the first three months of 1978 is Venezuela on 30 March, and Wikipedia lists it among Hong Kong's unofficial matches. Taiwan v Panama (1975) is not in Panama's list; India v Taiwan (1975 and 2006) is not in Taiwan's list (which ends in 2005) or, for 1975, India's; Singapore v Taiwan (1962 and 1965) and Hong Kong v Taiwan (1956) are not in Taiwan's list.
- **Macau**: none of Macau's open matches (the Hong Kong v Macau Interport matches of 1958–2001, Macau 0–2 Thailand in 1975 with no day, and the rest) is in Macau's own list (Hong Kong's list has some of the Interport matches, but both sides must count a match).
- **Hong Kong's other early friendlies**: those not in Hong Kong's list, such as New Zealand in 1964, which New Zealand does not number either, and the Merdeka matches dealt with in the South East Asia part.

**Held matches settled by a third record** (1 December 2026). Matches held in the Africa parts above because Elo and RSSSF disagreed; each is in now because a third record sides with one of them.

| Date | Home | Score | Away | Match | Records |
|---|---|---|---|---|---|
| 1972-10-29 | Niger | 1–2 | Upper Volta | All-Africa Games qualifier, Lomé | Elo (2–1) and RSSSF's page on the 1973 African Games (Niger 1–2 Upper Volta at Lomé, Niger having declined to host it for security reasons); RSSSF's national list has 2–0. The other five matches of the group were already in |
| 1979-12-21 | Algeria | 3–0 | Morocco | Olympic qualifier, second leg | RSSSF and Wikipedia's page on the 1980 Olympic qualifiers (21 December, with the scorers Belloumi, Kouici and Assad); Elo has 24 December. The first leg, Morocco 1–5 Algeria on 9 December, was already in |
| 1987-10-04 | Tunisia | 0–0 | Egypt | Olympic qualifier, Tunis | Elo, Wikipedia's page on the 1988 Olympic qualifiers and National Football Teams; RSSSF has the venues the other way round |
| 1987-11-13 | Egypt | 0–1 | Tunisia | Olympic qualifier, Cairo | Elo and Wikipedia's page on the 1988 Olympic qualifiers; RSSSF has the venues the other way round |
| 2001-07-07 | Gambia | 1–0 | Burkina Faso | WAFU Nations Cup qualifier | Elo, RSSSF's page on the 2001 WAFU Nations Cup (put off from 7 April, when Burkina Faso were stranded on the way) and 11v11; RSSSF's national list has 0–0 |

### African Cup of Nations: gaps found while giving reasons (1 December 2026)

- **Somalia v Uganda, 1974 qualifying.** Added 1 December 2026: Somalia 2–0 Uganda (Mogadishu, 12 August 1973) and Uganda 5–0 Somalia (Kampala, 26 August 1973), both in RSSSF's 1974 page and 11v11, with Wikipedia's qualifying page agreeing.
- **Somalia v Burundi, 1976 qualifying.** The site dates the two legs 10 and 24 August 1974, as 11v11 does; RSSSF's 1976 page has 10 and 24 August 1975. Settled 1 December 2026: the site's 1974 dates stay. RSSSF's 1976 page gives the same pair of dates to every tie of a round (10 and 24 August 1975 for three preliminary ties, 14 and 28 September 1975 for the first round, 26 October and 9 November 1975 for most of the second), which look like the scheduled windows rather than the days played, and they cannot all be right: Burundi, the winner of this tie, met Egypt in the first round, and Egypt had already beaten Tanzania in the second round on 1 August 1975 (11v11, Egypt's 1975 results; the archive has the same day). The archive puts Burundi v Egypt on 24 March and 19 April 1975, as National Football Teams does, which fits; RSSSF, 11v11 and wildstat have 14 and 28 September 1975. That pair is left as it is too, since the September dates fall after Egypt's later-round tie.
- **Mali, 1980.** Mali is not in RSSSF's 1980 qualifying list. A feature on myjoyonline.com says Mali was banned from CAF and FIFA matches for two years after the referees were beaten in Bamako on 17 June 1977. Settled 1 December 2026: Wikipedia's 1978 qualifying page confirms that Mali was disqualified from the 1978 tie with Ivory Coast after the officials were assaulted, but Mali played the All-Africa Games qualifiers (December 1977), the All-Africa Games (July 1978) and the Olympic qualifiers with Algeria (April 1979), so a two-year ban is not borne out. Mali 1980 now reads "did not enter", like every other side absent from both RSSSF's and Wikipedia's 1980 lists.

### Women's 2014 Caribbean Cup, first round (1 December 2026)

Wikipedia's page on the 2014 CFU Women's Caribbean Cup, the Caribbean qualifying for the 2014 CONCACAF Women's Championship, has five first-round groups (Antigua and Barbuda, Puerto Rico, Turks and Caicos Islands, Haiti and the Dominican Republic as hosts). Only the final round in Trinidad was on the site, so Aruba, Barbados, the Cayman Islands, Cuba, the Dominican Republic, Saint Lucia, Saint Vincent and the Grenadines, Suriname, the Turks and Caicos Islands and the US Virgin Islands read "Did not play qualifying" for 2014.

**Added 1 December 2026:** all 21 first-round matches (23 May to 22 June 2014), each in RSSSF's 2014 Women's Caribbean Cup page and in CONCACAF.com's reports with the same score and date. Group 5's three matches are each in their own CONCACAF report. One order differs: RSSSF has US Virgin Islands 0–0 Saint Vincent and the Grenadines on 25 May; CONCACAF lists Saint Vincent first, and the site follows CONCACAF (the match was at a neutral ground, so the rating is the same either way).

Also open: how Jamaica (1998) and Guyana, Haiti, Jamaica, Martinique and Puerto Rico (2000) stood in the Caribbean qualifying for those women's championships. RSSSF's 1998 page describes only part of it, and the 2000 Caribbean Women's Championship was played in November 2000, after the 2000 Gold Cup.

### Same day, same score, one team different (1 December 2026)

A scan of every men's match for a side that has two results with the same score on the same day, against different opponents. 18 pairs came up.

**Fixed** (each checked against at least two outside records):

| Date | Kept | Taken out | Why |
|---|---|---|---|
| 1949-01-16 | Vietnam Republic 3–3 South Korea (Saigon) | the archive's "Vietnam 3–3 South Korea" | the same match: the archive files South Vietnam as "Vietnam" before 1976 |
| 1954-05-01 | Taiwan 3–2 Vietnam Republic (Manila, Asian Games) | the archive's "Taiwan 3–2 Vietnam" | as above |
| 1954-05-03 | Philippines 2–3 Vietnam Republic (Manila, Asian Games) | the archive's "Philippines 2–3 Vietnam" | as above |
| 1967-04-02 | Togo 1–0 Nigeria (Lomé, African Cup of Nations qualifier) | the archive's "Togo 1–0 Niger" | Nigeria's results list, 11v11 and National Football Teams all have Nigeria |
| 1981-08-22, 1981-08-24 | the archive's Iraq 4–0 and 2–2 Ghana (Baghdad) | the hand-added Iraq v Guinea rows | 11v11 (Iraq's and Ghana's records) and Ghana's 1981 list have Ghana |
| 1982-11-21 | the archive's South Korea 3–0 South Yemen (New Delhi, Asian Games) | the hand-added South Korea 3–0 Yemen DPR | the same match under two names; "South Yemen" is now read as Yemen DPR everywhere |
| 1996-12-21 | Zimbabwe 2–2 Zambia (Harare) | the archive's "Zimbabwe 2–2 Tanzania" | 11v11 (both teams), National Football Teams and RSSSF have Zambia |
| 2012-06-27, 2012-06-30 | (none) | the hand-added Iraq 2–1 Egypt and Egypt 1–1 Lebanon (Arab Cup) | Egypt sent its Olympic side to the 2012 Arab Cup (Ahram Online, 3 April and July 2012; National Football Teams lists "Egypt (Olympic)"); the senior side was in Bangui on 30 June |
| 2023-06-13 | Curaçao 0–0 Puerto Rico (Fort Lauderdale) | the archive's "Curaçao 0–0 Costa Rica" | ESPN, Wikipedia and National Football Teams have Puerto Rico |

**Both real**: England beat Ireland and Wales on 5 March 1892 (two sides played the same day); Sweden 0–0 Finland (Solna) and Sweden 0–0 Norway (Gothenburg) on 14 August 1963, both listed by RSSSF; Argentina 0–2 Brazil and Uruguay 2–0 Argentina on 2 December 1923 (the years of the rival Argentine associations).

**Settled 1 December 2026**:
- 1939-11-12: the archive's Bohemia and Moravia 4–4 Austria in Prague is taken out. Bohemia and Moravia played Germany in Breslau that day, 4–4 (DFB data centre; RSSSF's Bohemia and Moravia list), and that match stays. The Prague meeting with the Ostmark side was 5–5 and earlier in 1939 (31 August or 22 October in the records), when Austria was part of Germany, so it is no full international for Austria.
- 1965-03-14: Tunisia 0–0 Algeria, the All-Africa Games qualifier in Tunis, is on that day in RSSSF's 1965 African Games page and on 11v11 (with Tunisia's line-up), so it stays. Morocco 0–0 Tunisia in Tripoli the same day is taken out: RSSSF's Morocco and Tunisia lists both mark it as not a full international.
- 1966-03-18: Morocco 1–0 Tunisia at the 1966 Tripoli Fair Tournament is taken out (both lists mark it the same way). Libya 4–0 Morocco moves from 11 to 12 March 1966 (RSSSF's tournament page and Morocco list; 11v11). Iraq 0–1 Morocco moves from 18 to 15 March and Libya 0–2 Iraq from 14 to 18 March: RSSSF's tournament page has those days, its Morocco list has Morocco v Iraq on 15 March, 11v11 has Libya v Iraq on 18 March, and Wikipedia's Iraq results have Iraq playing on 11, 15, 18 and 19 March and not on the 14th. Morocco's other matches there (Libya, Iraq twice) are in Morocco's list, so they stay, though Wikipedia calls the side Morocco B.
- 2001-01-17: Chile 2–0 Uzbekistan and Uzbekistan 5–0 Bahrain (12 January) at the Millennium Super Soccer Cup in India are taken out. Uzbekistan's senior side was in Israel on 17 January; neither RSSSF's Uzbekistan list nor Wikipedia's Uzbekistan results page has its Calcutta matches. Chile 2–0 Bahrain stays: Chile's list (its match 539) and Bahrain's list both count it.

**Still open**:
- Tunisia at the Tripoli Fair Tournaments (settled 1 December): RSSSF's Tunisia list counts none of Tunisia's Tripoli matches. Its only entries are the two Morocco games, both starred as not full internationals; on 14 March 1965 the national side was drawing 0–0 with Algeria in Tunis while a Tunisia side played Morocco in Tripoli. So Tunisia 1–0 Kuwait (19 March 1965), Iraq 2–0 Tunisia (11 March 1966) and Libya 0–0 Tunisia (14 March 1966) are taken out of the hand-added list, though Kuwait's and Iraq's Wikipedia results count theirs: a match counts only if both associations count it.
- Iraq's 1966 Arab Cup in Baghdad (settled 1 December): the archive's dates (Kuwait 1 April, Jordan 2, Bahrain 5, Lebanon 7, Libya 9 and Syria 10) are also RSSSF's own Arab Cup page's and Wikipedia's 1966 Arab Cup page's, so they stand; only RSSSF's Iraq list differs.

### Rival pairs checked against outside lists (22 November 2026)

Each pair's matches were set beside RSSSF's list for the pair (or for each country), World Football Elo Ratings and, where its pages could be seen, 11v11. Formline counts a match only when both associations count it as a full international, and adds or changes nothing on one record's word alone.

No difference in which matches are held: Scotland v Wales (107), Scotland v Northern Ireland (96), Wales v Northern Ireland (97), Finland v Sweden (91), Argentina v Paraguay (107), Argentina v Chile (93) and Chile v Peru (88). RSSSF dates a few of these one day apart from the archive (Paraguay v Argentina 20 May 1919, 28 October 1923 and 12 October 1967; Chile v Peru 16 July 1975); the archive's dates stand until a second record is seen. Looked at again on 1 December, and the archive's dates stand: Argentina 4–3 Paraguay on 29 October 1923 (RSSSF's own tournament page, Wikipedia, 11v11 and albicelestes), Paraguay 1–1 Argentina on 13 October 1967 (Wikipedia, 11v11 and albicelestes), Chile 1–1 Peru on 17 July 1975 (Wikipedia and RSSSF's tournament page, which opens the Cup on the 17th) and Paraguay 1–2 Argentina on 21 May 1919 (11v11, National Football Teams and albicelestes; Wikipedia's Paraguay page sides with RSSSF's 20 May). RSSSF does not number Chile 0–2 Argentina of 21 September 1913 in its list for the pair, though its Chile list does; it stays.

Rows in the archive that only one association counts, or neither (left out by Formline):

| Date | Home | Score | Away | Venue | Why |
|---|---|---|---|---|---|
| 1950-06-25 | Denmark | 1–4 | Norway | Aarhus | official for Denmark only (RSSSF; 11v11 has it as unofficial for Norway) |
| 1957-07-12 | Denmark | 1–3 | Norway | Reykjavík | official for neither (RSSSF); Norway won 3–1 |
| 1981-02-28 | Norway | 2–4 | Sweden | Lahti (indoor) | official for Sweden only (RSSSF); 11v11 dates it 13 February |
| 2018-01-11 | Denmark | 0–1 | Sweden | Abu Dhabi | official for Sweden only: Denmark fielded its League XI (RSSSF) |
| 1983-09-03 | Malaysia | 0–0 | Singapore | Kuala Lumpur | Singapore's Olympic side (RSSSF, Santokh Singh's appearances) |
| 1983-09-10 | Singapore | 0–1 | Malaysia | Singapore | Singapore's Olympic side (same) |

Three rows of Formline's own hand-added list were taken out for the same reason: Sweden 1–0 Denmark (31 January 2000), Norway 4–2 Denmark (2 February 2000) and Finland 2–1 Denmark (4 February 2000), Nordic Championship matches at La Manga in which Denmark fielded its League XI. World Football Elo Ratings counts them; RSSSF marks them official for Denmark's opponents only.

Matches the archive lacks (added to `build/store/manual-men.csv`):

| Date | Home | Score | Away | Competition, venue | Records |
|---|---|---|---|---|---|
| 1970-09-13 | Norway | 2–4 | Sweden | Nordic Championship, Oslo | RSSSF (official match 81 of the series), Elo, 11v11 |
| 1983-05-19 | Denmark | 2–2 | Norway | Olympic qualifier, Aarhus | RSSSF (official match 75), Wikipedia (Norway's match 434), RSSSF Norway; Elo and 11v11 leave it out |
| 1983-08-17 | Norway | 1–1 | Denmark | Olympic qualifier, Oslo | RSSSF (official match 76), Wikipedia (Norway's match 439); Elo and 11v11 leave it out |
| 1971-08-20 | Malaysia | 4–2 | Singapore | Merdeka Tournament fifth-place match, Kuala Lumpur | RSSSF (tournament page and the pair's list), Wikipedia, 11v11 |
| 1978-05-05 | Malaysia | 3–2 | Singapore | King's Cup final, Bangkok | RSSSF (the pair's list), Elo, 11v11 |
| 1965-02-27 | Kenya | 3–0 | Uganda | African Cup of Nations qualifier | Elo; RSSSF's Kenya and Uganda lists (28 February) |
| 1965-03-13 | Uganda | 3–1 | Kenya | African Cup of Nations qualifier | Elo; RSSSF's Kenya and Uganda lists |
| 1972-10-08 | Uganda | 2–0 | Kenya | Friendly | same |
| 1981-07-25 | Kenya | 0–0 | Uganda | Friendly | same |
| 1986-12-12 | Kenya | 3–0 | Uganda | Jamhuri (independence day) match | same |
| 1991-06-27 | Uganda | 0–0 | Kenya | Friendly | same |
| 1996-05-05 | Kenya | 2–1 | Uganda | Friendly | same |
| 1996-05-07 | Kenya | 1–0 | Uganda | Friendly | same |

A wrong score and wrong dates:

- 1971-08-23 Singapore 2–4 Malaysia (Kallang): the match that day was 2–2 in the Pesta Sukan Cup, Malaysia winning 5–4 on penalties (RSSSF's list for the pair; 11v11). 2–4 is the Merdeka Tournament score of three days earlier, turned round. RSSSF's Pesta Sukan page says Malaysia may have used players who had not appeared in the Merdeka Tournament.
- 1971-10-30 Malaysia 1–1 Singapore (Saigon): played 31 October (RSSSF; 11v11).
- Kenya v Uganda, Gossage Cup: 1932-08-25 Uganda 13–1 Kenya was played 14 December 1932; 1938-10-10 Kenya 1–3 Uganda on 26 March 1938; 1939-11-28 Uganda 5–2 Kenya on 25 March 1939; 1944-11-07 Kenya 2–1 Uganda on 25 March 1944 (RSSSF and Elo agree on each). 1935-05-11 Kenya 1–3 Uganda is the 1936 match (Elo: 28 March 1936; RSSSF has it in 1936 without a day). 1966-11-30 Uganda 1–2 Kenya was played 8 October 1966, for Uganda's independence anniversary (Elo; RSSSF's Kenya list; RSSSF's Uganda list says 8 November).

Not settled, because the outside lists disagree with each other (nothing changed):

- **Malaysia v Singapore** (settled 1 December 2026). Singapore 3–1 Malaysia of 10 November 1982 is taken out: it is in no record but the archive (not in RSSSF's Malaysia v Singapore, Malaysia or Singapore lists, nor in Wikipedia's Singapore results, official or unofficial, or Malaysia's, nor 11v11, whose Singapore list has Singapore v Saudi Arabia on 12 November). The friendly of 18 August 1984 was 0–0 (RSSSF's list for the pair; Wikipedia's Singapore and Malaysia results), not 1–1 (the archive; 11v11). The 1971 Vietnam Independence Cup semi-final goes back to the archive's 30 October (RSSSF's tournament page; Wikipedia's Singapore and Malaysia results), undoing the move to 31 October (RSSSF's list for the pair; 11v11). Kept: 15 December 1985 for the SEA Games semi-final (Wikipedia's tournament page and Malaysia's results; 11v11) against RSSSF's 14th, and 25 May 1989 for the World Cup qualifier (Wikipedia's Singapore results; 11v11; RSSSF's older lists). Still left out: Singapore 4–0 Malaysia of 26 August 1986 (Merlion Cup), which RSSSF's Malaysia list marks as probably a B or youth side; Elo's 1985 friendlies and Sportsman's Trophy matches (one record each).
- **Malaysia v Thailand** (settled 1 December 2026). The archive's 27 October 1962, 31 October 1970, 15 May 1971 and 29 August 1980 matches are all in Wikipedia's Thailand results (and the last three in Malaysia's). Of the matches RSSSF's Malaysia list has and the archive lacks: the 3–3 at the 1975 President's Cup (13 May) was Perak, a state side (Wikipedia's tournament page, citing the Dong-a Ilbo); the 1980 King's Cup match was against Malaysia B, 1–0 on 21 November (RSSSF's tournament page). Held, under the rule that both associations count a match: the Olympic qualifiers of 23 April 1984 (0–0, Singapore) and 14 and 18 March 1987 (Thailand 1–0, then 2–2, Kuala Lumpur), which RSSSF's tournament pages, its Malaysia list and Wikipedia's Malaysia results have, but Wikipedia's Thailand results and Elo leave out, like all of Thailand's Olympic qualifiers of those years. The 1972 King's Cup matches stay (both countries' Wikipedia results count them).
- **Kenya v Uganda** (settled 1 December 2026). Uganda 2–3 Kenya at the 1965 Gossage Cup (28 September, Kampala) was a Kenya win, not 2–2 (RSSSF's East and Central African Championship page and Kenya's list, with the scorers; Wikipedia's 1965 Gossage Cup; 11v11; Kenya's 8–5 goal tally for the tournament needs it). The CECAFA Cup semi-finals of 24 November 1981 (Kenya 3–1) and 27 November 1996 (Uganda 2–0) are in RSSSF's tournament pages and Wikipedia's, so they stay though RSSSF's country lists lack them. The 2 December 1949 match both RSSSF country lists claim is not in RSSSF's tournament page, where Uganda did not meet Kenya in Zanzibar; it stays out. Held: Uganda 0–0 Kenya of 1 September 1963, in RSSSF's Kenya list only. The Gossage Cup dates before 1946 not listed above rest on one record each.

### Both legs of a tie on the same date (10 pairs)

Home and away legs, in different cities, filed under one date, so one date in each pair is probably wrong. (The Argentina v Uruguay double-headers of 1916–29 are left out: those were real, with two teams playing in two cities on the same day.)

| Date | Home | Score | Away | Tournament | Venue | neutral |
|---|---|---|---|---|---|---|
| 1950-10-28 | Turkey | 3–1 | Egypt | Mediterranean Cup | Ankara, Turkey | FALSE |
| 1950-10-28 | Egypt | 3–0 | Turkey | Mediterranean Cup | Cairo, Egypt | FALSE |
| 1969-02-02 | Uganda | 2–1 | Cameroon | African Cup of Nations qualification | Kampala, Uganda | FALSE |
| 1969-02-02 | Cameroon | 2–0 | Uganda | African Cup of Nations qualification | Yaoundé, Cameroon | FALSE |
| 1969-06-29 | Zambia | 2–2 | Cameroon | African Cup of Nations qualification | Ndola, Zambia | FALSE |
| 1969-06-29 | Cameroon | 2–1 | Zambia | African Cup of Nations qualification | Yaoundé, Cameroon | FALSE |
| 1971-10-06 | Bermuda | 0–2 | Mexico | CONCACAF Championship qualification | Hamilton, Bermuda | FALSE |
| 1971-10-06 | Mexico | 4–0 | Bermuda | CONCACAF Championship qualification | Mexico City, Mexico | FALSE |
| 1973-04-08 | Ethiopia | 2–1 | Tanzania | African Cup of Nations qualification | Addis Ababa, Ethiopia | FALSE |
| 1973-04-08 | Tanzania | 3–0 | Ethiopia | African Cup of Nations qualification | Dar es Salaam, Tanzania | FALSE |
| 1973-06-05 | Zambia | 3–1 | Madagascar | African Cup of Nations qualification | Ndola, Zambia | FALSE |
| 1973-06-05 | Madagascar | 2–1 | Zambia | African Cup of Nations qualification | Antananarivo, Madagascar | FALSE |
| 1973-07-15 | Zambia | 5–1 | Nigeria | African Cup of Nations qualification | Lusaka, Zambia | FALSE |
| 1973-07-15 | Nigeria | 3–2 | Zambia | African Cup of Nations qualification | Lagos, Nigeria | FALSE |
| 1975-03-22 | Morocco | 4–0 | Senegal | African Cup of Nations qualification | Fez, Morocco | FALSE |
| 1975-03-22 | Senegal | 2–1 | Morocco | African Cup of Nations qualification | Kaolack, Senegal | FALSE |
| 1975-03-23 | Sudan | 1–0 | Kenya | African Cup of Nations qualification | Khartoum, Sudan | FALSE |
| 1975-03-23 | Kenya | 0–2 | Sudan | African Cup of Nations qualification | Nairobi, Kenya | FALSE |
| 1979-10-22 | Guadeloupe | 1–3 | Saint Vincent and the Grenadines | CFU Caribbean Cup qualification | Basse-Terre, Guadeloupe | FALSE |
| 1979-10-22 | Saint Vincent and the Grenadines | 0–0 | Guadeloupe | CFU Caribbean Cup qualification | Kingstown, Saint Vincent and the Grenadines | FALSE |

## Women's archive (martj42/womens-international-results)

### Wrong scores (found 13 to 18 November 2026 by checking against Wikipedia's results pages and API-Football)

The first three are in the archive as 0–0, and each was confirmed from the federation or a match report. The last eight are scores on which API-Football and Wikipedia agree against the archive.

| Date | Home | Archive | Away | Tournament | Should be | Sources |
|---|---|---|---|---|---|---|
| 2024-10-30 | United States | 0–0 | Argentina | Friendly | **3–0** (Louisville) | U.S. Soccer match report; both teams' Wikipedia pages |
| 2024-10-29 | Brazil | 0–0 | Colombia | Friendly | **3–1** (Cariacica) | ESPN; both teams' Wikipedia pages |
| 2018-03-26 | Australia | 0–0 | Thailand | Friendly | **5–0** (Perth) | Football Australia; both teams' Wikipedia pages |
| 2026-02-13 | China | 1–0 | Vietnam | Friendly | **6–1** (Shenzhen) | API-Football; both teams' Wikipedia pages |
| 2026-02-27 | Morocco | 3–0 | Burkina Faso | Friendly | **5–0** (Rabat) | API-Football; both teams' Wikipedia pages |
| 2024-10-23 | Venezuela | 0–2 | Thailand | Friendly | **2–0** (Mexico City; the score is the wrong way round) | API-Football; Thailand's Wikipedia page |
| 2024-02-16 | Panama | 0–2 | Paraguay | Friendly | **2–0** (the score is the wrong way round) | API-Football; both teams' Wikipedia pages |
| 2023-09-26 | Chile | 1–0 | New Zealand | Friendly | **2–1** | API-Football; both teams' Wikipedia pages |
| 2024-10-30 | Costa Rica | 0–0 | Panama | Friendly | **0–2** (Alajuela) | API-Football; both teams' Wikipedia pages |
| 2022-11-11 | France | 1–2 | Norway | Friendly | **2–1** (La Nucia; the score is the wrong way round) | API-Football; both teams' Wikipedia pages |
| 2021-10-25 | Trinidad and Tobago | 1–0 | Panama | Friendly | **1–1** | API-Football; both teams' Wikipedia pages |

A venue to look at: Cameroon 1–3 Nigeria (2026-03-03) is in the archive in Montpellier, France, as a neutral match; both teams' Wikipedia pages have it at the Stade Militaire in Yaoundé, three days after the first of the two matches there.

### Matches the archive does not hold (updated 19 November 2026)

551 women's matches the archive lacks are in [`build/store/manual-women.csv`](../build/store/manual-women.csv), in the archive's own columns with a source for each. The latest 309 were found from 14 to 19 November 2026 by setting API-Football's results for late August 2019 to October 2026 beside the archive, and each is also on Wikipedia (for 2023 and early 2024, often on the teams' pages as they stood a few weeks after the match, since few women's teams have results pages):

- **EAFF E-1 Championship 2025, all six matches of the final tournament** (9 to 16 July, Suwon and Hwaseong): Japan 4–0 Taiwan, South Korea 2–2 China, Taiwan 2–4 China, Japan 1–1 South Korea, Japan 0–0 China, South Korea 2–0 Taiwan. The archive holds the 2022 tournament and the 2023 qualifying.
- **Friendlies of 2025:** United Arab Emirates 3–1 Bangladesh twice (26 February and 2 March, Dubai), Lebanon 1–1 Comoros (5 April, Beirut; the archive has the 4–0 of 7 April), Senegal 0–1 Ghana (5 April, Thiès; the archive has the 1–0 of 8 April), Lebanon 2–1 Palestine (1 June, Jounieh), United Arab Emirates 2–2 Bahrain (2 June), Iran 8–0 and 7–0 Iraq (10 and 12 June, Tehran), Saudi Arabia 1–0 Bahrain (12 June, Taif), Morocco 1–0 Cape Verde (15 June, Salé), Morocco 4–2 Malawi (19 June, Kenitra), Ghana 3–1 Malawi (21 June, Benslimane), Uzbekistan 4–0 Palestine (24 June, Tashkent), Mali 1–1 Zambia (30 June, Mohammedia).
- **Abandoned:** Singapore v Hong Kong (15 June 2025, Choa Chu Kang), stopped by the weather with Hong Kong leading 1–0.
- **Friendlies of 2024:** Moldova 1–0 Saudi Arabia twice (7 August in the Czech Republic, 11 August in Austria), Mali 0–1 Botswana (30 November, Morocco).
- **Three more friendlies of 2020** (the last three rows of the file), each on both teams' pages of the time: Myanmar 1–2 and 1–1 Thailand (25 and 28 January, Mandalay) and Estonia 1–0 Latvia (12 August, Tallinn).
- **48 more friendlies, November 2020 to October 2021** (the 48 rows before those), each on both teams' pages of the time. Among them: Ghana 3–1 Morocco (26 November 2020, Accra), Ethiopia 11–0 and 3–0 South Sudan (April 2021, Addis Ababa), Belarus 6–0 Iran and Uzbekistan 5–0 Iran (June 2021, Belarus), Iceland 3–2 and 2–0 Republic of Ireland (June 2021), Jamaica 1–0 Nigeria and Portugal 3–3 Nigeria (June 2021, Houston), Nicaragua 1–0 Dominican Republic (7 July 2021, Panama City) and India's four matches in the UAE and Bahrain (October 2021). Malawi 17–0 Seychelles of 25 September 2023 is held back: the archive has a 17–0 three days later, and it may be the same match.
- **44 more friendlies, November 2021 to April 2022** (the 44 rows before those), each on both teams' pages of the time. Among them: Zambia 3–0 South Africa (11 February 2022), Romania 1–6 Austria and Switzerland 0–3 Austria (February 2022, Marbella), Greece 1–0 and 2–2 Israel, Colombia 2–2 and 0–0 Venezuela and Morocco 2–0 Ghana (April 2022), Colombia 1–0 Uruguay (30 November 2021; the archive has the 3–2 of 28 November), Philippines v Fiji and v Tonga twice each in Sydney (April 2022).
- **68 more friendlies, May 2022 to October 2024** (the 68 rows before those), each on both teams' pages as they stood about ten weeks after the match. Among them: Poland 1–3 Iceland and Portugal 4–0 Greece (June 2022), Czech Republic 3–3 Hungary, Poland 4–0 Morocco and Belarus 0–2 and 2–2 Russia (October 2022), Portugal 5–0 Haiti, Serbia 1–0 and 0–1 Russia, Colombia 1–0 Zambia and Jamaica 1–0 and 1–2 Paraguay (November 2022), Luxembourg 5–5 and 2–1 Faroe Islands (April 2023).
- **89 friendlies from December 2022 to July 2024**, the largest gap found so far; the rows are the 89 before those. Among them: Czech Republic 3–0 Slovakia, Slovenia 0–3 Serbia, Portugal 2–0 Ukraine, Hungary 1–0 Greece, Russia 2–0 Iran (18 July; the 4–0 of 14 July is left out, Iran's record calling it unofficial), Georgia 5–0 and 3–1 Armenia (all July 2023), Morocco 0–1 Jamaica (16 July 2023, Melbourne), Czech Republic 2–0 Morocco (6 April 2023), France 5–0 Uzbekistan (5 July 2024), Paraguay 0–3 and 1–1 Russia (30 November and 3 December 2023).
- **Central American and Caribbean Games 2026, all 16 matches** (29 July to 6 August, Moca and Santiago de los Caballeros; senior national teams). Final: Colombia 1–1 Mexico, Mexico 4–2 on penalties. Semi-finals: Venezuela 2–2 Colombia (Colombia 4–3 on penalties) and Mexico 4–1 El Salvador after extra time. The archive holds the 2010, 2014, 2018 and 2023 tournaments.
- **Friendlies, the first of two matches where the archive has only the second:** Hong Kong 3–2 Malaysia (2025-10-22, Tseung Kwan O, behind closed doors), Uzbekistan 1–0 Iran (2025-12-02, Tashkent; the archive has the 2–0 of 29 November), Cameroon 1–0 Nigeria (2026-02-28, Yaoundé), Egypt 0–3 Algeria (2026-02-28, Cairo), Nigeria 2–1 Senegal (2026-06-05, Ikenne), Egypt 1–1 Tunisia (2026-06-05, Cairo; Egypt 4–2 on penalties), Morocco 4–2 Benin (2026-06-05, Rabat).
- **Other friendlies:** Djibouti 4–1 Somalia (2025-10-24, Djibouti City), Eswatini 1–1 Lesotho (2025-11-22, Lobamba; Eswatini's page has 23 November), Tonga 4–1 Tahiti (2025-12-01, Avarua, Cook Islands), Fiji 2–1 American Samoa (2026-02-21, Ba), Kenya 0–2 Benin (2026-03-02, Abidjan), United Arab Emirates 0–0 Tajikistan (2026-03-05, Dubai), Morocco 3–0 Cape Verde (2026-03-07, Rabat), Nigeria 2–1 Tanzania (2026-07-22, Casablanca).
- Cook Islands 1–0 and 3–0 Afghanistan (4 and 8 June 2026, Auckland). Afghanistan here is Afghan Women United, the side the archive lists as Afghanistan in the FIFA Unites Women's Series of 2025.

### Flagged neutral, but the venue is in the away side's country (6 rows)

Some of these may be the listed home side's designated home match played in the opponent's country (Haiti and Ukraine played home matches abroad in 2023). If so, the rows follow the archive's convention, but the neutral flag hides that the away side was playing at home. Worth a look in case any are a wrong venue or a home/away swap instead.

| Date | Home | Score | Away | Tournament | Venue | neutral |
|---|---|---|---|---|---|---|
| 2015-04-06 | Georgia | 1–2 | Malta | UEFA Euro qualification | Hamrun, Malta | TRUE |
| 2023-10-29 | Guyana | 1–0 | Suriname | CONCACAF Gold Cup qualification | Paramaribo, Suriname | TRUE |
| 2023-10-30 | Haiti | 13–0 | Saint Kitts and Nevis | CONCACAF Gold Cup qualification | Basseterre, Saint Kitts and Nevis | TRUE |
| 2023-10-31 | Ukraine | 1–0 | Greece | UEFA Nations League | Heraklion, Greece | TRUE |
| 2023-12-01 | Ukraine | 0–1 | Poland | UEFA Nations League | Stalowa Wola, Poland | TRUE |
| 2023-12-05 | Mexico | 1–0 | Trinidad and Tobago | CONCACAF Gold Cup qualification | Port of Spain, Trinidad and Tobago | TRUE |

### Not flagged neutral, but played outside the home side's country (5 rows)

| Date | Home | Score | Away | Tournament | Venue | neutral |
|---|---|---|---|---|---|---|
| 2013-04-04 | Faroe Islands | 3–3 | Montenegro | FIFA World Cup qualification | Vilnius, Lithuania | FALSE |
| 2013-04-09 | Faroe Islands | 2–1 | Georgia | FIFA World Cup qualification | Vilnius, Lithuania | FALSE |
| 2026-06-05 | New Zealand | 1–2 | Haiti | Friendly | Antequera, Spain | FALSE |
| 2026-06-08 | Equatorial Guinea | 1–3 | Haiti | Friendly | Antequera, Spain | FALSE |
| 2026-06-09 | New Zealand | 0–0 | Morocco | Friendly | Antequera, Spain | FALSE |

### Venue country

| Date | Home | Score | Away | Tournament | Venue | neutral |
|---|---|---|---|---|---|---|
| 2026-06-08 | Nigeria | 3–0 | Senegal | Friendly | Ikenne, Senegal | FALSE | Ikenne is in Nigeria, not Senegal

### One team or competition under two spellings

| Used | Also used | |
|---|---|---|
| United States Virgin Islands (24 matches) | U.S. Virgin Islands (10) | team |
| Turks and Caicos Islands (15 matches) | Turks and Caicos (3) | team |
| Shetland (5 matches) | Shetland Islands (4) | team |
| UEFA Nations League (318) | UEFA Women's Nations League (20) | tournament |
| WAFF Championship (79) | WAFF Women's Championship (10) | tournament |
| CONCACAF Olympic Qualifying Tournament (55) | Olympic qualifyication (2) | tournament |

"Olympic qualifyication" is a misspelling; those two matches are the 2023 CONCACAF Olympic play-off (Jamaica v Canada).

### Former names

The women's archive has no `former_names.csv`, and files some teams under period names (Serbia and Montenegro, Macedonia, Netherlands Antilles, FR Yugoslavia) while filing others under current names (Russia for the 1991–92 USSR/CIS matches). A former-names file like the men's would make both readable the same way.


### Women before 2014, checked against Wikipedia (1 December 2026)

Every women's archive match before 2014 with a score (5,200) was set against the match boxes on Wikipedia: the national-team results pages (164), about 5,000 pages under the tournament categories, and 305 more found by search. 4,556 match a box with the same two teams and score within a day.

**Taken out** (each the same match as a hand-added row on the right date):

| Archive date | Match | Played | Records |
|---|---|---|---|
| 2004-05-12 | Eritrea 1–1 Tanzania | 12 June 2004, Asmara (second leg; first leg 29 May) | RSSSF; Wikipedia (both teams and the qualifying page) |
| 2005-05-06 | Thailand 3–2 India | 20 June 2005, Hanoi (Asian Cup qualifying quarter-final) | RSSSF; Wikipedia |
| 2005-05-06 | Uzbekistan 1–2 Myanmar | June 2005, Hanoi (RSSSF 19 June, Wikipedia 20 June) | RSSSF; Wikipedia |
| 2018-05-07 | Burkina Faso 2–1 Gambia | 7 April 2018, Ouagadougou | Burkina24; Gambia FA; Wikipedia |

**A team page disagrees, the archive stands** (RSSSF or the tournament page agrees with the archive): Hungary 3–0 Bulgaria (31 May 1992; Hungary's page 0–1), Mexico 4–1 Argentina (2003 Pan American Games; Argentina's page reversed), Mexico 1–3 United States (6 April 2008), Guatemala 4–0 El Salvador (1 December 2001; RSSSF), Hong Kong 4–0 Maldives (17 June 2005; RSSSF), France 5–0 North Korea (28 July 2012), Pakistan 2–1 Maldives (SAFF 2010, December).

**A single team page gives another day; not checked further, archive kept**: Taiwan 2–0 Australia (Chunghua Cup 1984), China 10–0 Hong Kong and China 1–0 Taiwan (1990 Asian Games; RSSSF gives no days), Indonesia 0–2 Vietnam (1997), Vietnam 0–7 North Korea (1998), Thailand 1–0 Vietnam and Vietnam 3–0 Singapore (February 2007), Algeria 0–5 Nigeria (2007 African Games), Australia 7–0 Taiwan (August 2007), Tunisia 1–0 Algeria (UNAF 2009), South Korea 6–1 Vietnam (2010 Asian Games), Vietnam 0–0 Myanmar (AFF 2012).

**Hand-added rows a day out, corrected the same day**: Tunisia 0–0 Senegal, the friendly in Tunis, moved from 28 to 27 June 2022 (MAP's report, published the next morning, says it was played on the Monday; FBref has Monday 27 June; the 28th was the date first announced). Myanmar 4–1 Hong Kong, the second friendly in Yangon, moved from 27 to 26 October 2024 (Eurosport and gioscore, at the Yangon United Sports Complex).

**The 644 not confirmed at first, checked again (1 December 2026)**: against Wikipedia's team and tournament pages read more loosely (tables as well as match boxes; 430 confirmed) and RSSSF's tournament and country pages (Baltic Cups, Mundialito, Chunghua Cup, Island Games, Asian, African, Oceanian and European championships and qualifying, Pan American Games, Olympic qualifying, the São Paulo tournament, and the United States', Italy's, Finland's, the Netherlands' and Argentina's results; 171 confirmed), then one by one. Every match that stays now has a second record with the same score, and all but five the same day.

| Archive date | Match | What happened | Records |
|---|---|---|---|
| 1983-08-19 | Belgium 2–2 Denmark | out: played 8 October 1983, already in from the hand-added list | RSSSF (European Championship 1984); Wikipedia |
| 2010-11-03 | Morocco 0–1 Senegal | out: played 20 March 2010 (second leg), already in | RSSSF (African Championship 2010); Wikipedia |
| 2010-11-03 | Sierra Leone 1–1 Guinea | out: played 20 March 2010 (second leg), already in | RSSSF; Wikipedia |
| 2010-11-03 | Tanzania 1–1 Ethiopia | out: played 20 March 2010 (second leg), already in | RSSSF; Wikipedia |
| 2007-01-19 | United States 2–1 Italy (Carson) | out: in no results list; ESPN's page for it names a Canadian scorer | not in Wikipedia's US list (24 matches, U.S. Soccer's 19-1-4 for 2007), RSSSF's US list or RSSSF's Italy list; Italy played Scotland at home on 17 January |
| 1994-04-19 | Hungary 0–4 Norway | moved to 4 June 1994 | Wikipedia; RSSSF |
| 1994-06-04 | Norway 4–0 Finland | moved to 4 September 1994 | Wikipedia; RSSSF (Finland's results) |
| 2003-11-20 | Norway 6–0 Belgium | moved to 11 May 2003 | Wikipedia; RSSSF |
| 2004-02-20 | Belgium 2–0 Spain | moved to 2 May 2004 | Wikipedia; RSSSF |
| 2004-12-20 | Sweden 5–1 Serbia and Montenegro | moved to 12 May 2004 | Wikipedia, with UEFA's report dated 13 May; Finland's 4–0 over Serbia and Montenegro on 15 May came after it. RSSSF and Soccerdonna have 20 May |
| 2008-07-02 | Norway 0–4 United States | city Fredrikstad, not Oslo | U.S. Soccer; RSSSF; VOA |
| 1998-12-09/11 | Four Oceanian Championship matches | already moved to 9 and 11 October; RSSSF agrees | Wikipedia; RSSSF |

**Hand-added matches against the archive, same pair and score months apart (1 December 2026)**: 22 pairs found. 21 are separate matches: Ghana 1–0 South Africa (2006 African Championship; 2007 Olympic qualifier), Nigeria 1–0 South Africa (2008 Olympic qualifier; 2008 African Championship), Botswana 1–4 Zambia (2010 Olympic qualifier; 2011 COSAFA), Brazil 2–0 Chile (2013 Brasília tournament; 2014 Copa América), Senegal 0–0 Tunisia (2022, twice), Belarus 0–2 Russia (Borisov 2022; Minsk 2023), Colombia 1–0 Zambia (twice, November 2022), Ecuador v Paraguay (Ambato 2022; Ypané 2023), Nepal 1–1 Bangladesh (Dhaka; Asian Games 2023), Morocco 0–2 Zambia (friendly 2023; Olympic qualifier 2024), Venezuela 1–0 Uruguay (twice, September 2023), United States 3–0 Colombia (2023 friendly; 2024 Gold Cup), United States 2–2 Canada (Gold Cup; SheBelieves Cup 2024), Brazil 0–1 United States (Gold Cup final; Olympic final 2024), Bolivia v Peru (Montero; Lima 2024), Myanmar 4–1 Hong Kong (twice, October 2024), Cameroon 1–0 Nigeria (friendly in Yaoundé; Africa Cup of Nations 2026), Zambia 3–1 Zimbabwe (Lilongwe 2025; COSAFA third place 2026), Indonesia 1–1 Cambodia (ASEAN 2025; Bandung 2026; AFF Cup 2026), Mexico 1–0 Colombia (Hidalgo 2025; Central American and Caribbean Games 2026) and Mauritania 0–2 Gambia (twice, November 2026). The one copy: Equatorial Guinea 2–0 Kenya, which the archive has on 9 April 2018, before the first leg; it was the second leg on 9 June (Wikipedia; RSSSF), already in, so the archive row is out.

**Same day not on record, kept**: four 1997 Southeast Asian Games matches in Jakarta (Thailand 1–0 Philippines, Myanmar 1–0 Malaysia, Indonesia 1–1 Malaysia, Indonesia 0–2 Thailand; RSSSF gives the results but no days), and Germany 2–0 Netherlands in Berlin, 13 October 1957 (RSSSF's 1957 page cites a German book for a 2–0 in the Mommsenstadion "in October 1957"; it was not in the Dutch press).

**One record disagrees, the archive stands**: Thailand 5–1 Singapore (15 June 2005; Wikipedia lists five scorers, RSSSF has 4–0), Malaysia 0–13 South Korea (26 March 2008; Wikipedia, RSSSF has 0–14), Uruguay 2–4 Ecuador (20 July 2007; Wikipedia, RSSSF puts it on 18 July, the day Ecuador also played Brazil), United States 3–1 and 0–0 South Korea (1 and 5 November 2008; U.S. Soccer and RSSSF, Wikipedia's US list has 0–0 and 1–0).

The check also showed that the nightly Wikipedia reader skipped scores written with an HTML dash ("5&ndash;0", as on the 1994 Algarve Cup page); it reads them now.
