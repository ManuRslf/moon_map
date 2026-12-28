# How Moon Map got here

The steps from an empty folder to today's app, oldest first. To try each one yourself, see the
[demo walkthroughs](demo.md).

## 1. The Moon's position, proven first (8 December 2026)

Everything else depends on this, so it came before any map: where the Moon is for an exact place,
height and time, its phase, and when it rises and sets in that place's own time zone. The results are
tested against NASA JPL Horizons and agree within 1 arcminute ([how it is checked](accuracy.md)). The
screen was a plain form with numbers. [Screenshots](screenshots/M1/)

## 2. The map (9 December)

The numbers moved onto a map: a line from you towards the Moon, and two more for where it rises and
sets that day. Click or drag to change where you stand. [Screenshots](screenshots/M2/)

## 3. A first look (9 December)

A glass interface over a photo of the Moon, for computers, tablets and phones.
[Screenshots](screenshots/redesign/)

## 4. Moving through time (9 December)

A slider and a chart of the Moon's height, over 6 hours, a day or a week. The map, the numbers and
the link in the address bar all follow. [Screenshots](screenshots/M3/)

## 5. Making it simple, in three rounds (9 to 11 December)

1. One sentence now answers "can I see the Moon?", and long texts became short tooltips.
   [Screenshots](screenshots/refinement/)
2. Fewer panels, icons instead of text, and settings behind one gear.
   [Screenshots](screenshots/refinement-2/)
3. The map fills the screen. The place and the time are two small buttons, and everything else waits
   until you open it. This is today's layout. [Screenshots](screenshots/refinement-3/)

## 6. Lining up with the Alps (17 December)

Which summits does the Moon pass close to, seen from where you stand? They glow on the map, but only
if no higher ground hides them: the app follows the line of sight over real terrain heights.
[Screenshots](screenshots/alps/)

## 7. Weather, with its uncertainty (19 December)

The answer now counts the clouds. It compares 51 runs of the European forecast model and says how many
of them agree, instead of pretending to be sure. Clouds are drawn on the map, and you can drag the Moon
to change the time. [Screenshots](screenshots/M4/)

## 8. Going public (20 December)

A README for visitors, the walkthroughs and the accuracy notes on their own pages, and a noncommercial
[license](../LICENSE).

Then the preparations for going online: a page on privacy, terms and credits (Settings › Privacy and
terms), the notices of every library used, and [strict rules](../public/_headers) for the browser: it
may only contact the services named on that page. The browser tests run under the same rules.

## 9. Online (20 December)

Moon Map is live at [moon-map-1hz.pages.dev](https://moon-map-1hz.pages.dev), hosted by Cloudflare Pages. Each change to the main branch
goes online by itself.

## 10. The map first on phones (20 December)

On a phone, upright or sideways, the site now opens on the map alone, with the place and the time.
The verdict and the Moon card wait behind a **More info** button at the bottom right. Held sideways,
the card opens on the left and the map stays in view beside it. [Screenshots](screenshots/phone/)

## 11. Place search through Open-Meteo (21 December)

Once the site was online, the place search failed: the free Photon server refuses searches that
come from sites on `pages.dev`, the address this site uses. The search now goes to Open-Meteo,
which already provides the weather. It finds towns, villages, mountains and postcodes (GeoNames
data), but not street addresses.

## 12. The phone's compass, and a 3D view that didn't stay (24 December)

On a phone, the map shows which way you point it, corrected for the local magnetic declination, and
lights up when you face the Moon. The reading never leaves the phone.
[Screenshot](screenshots/M5/)

A street-level 3D view was built too, with terrain and buildings from Cesium, and taken out before it
went online. Cesium's free plan would have covered about 1,300 openings a month for all visitors
together, too few for a public site, and in a city the view was often just the nearest wall. The
useful part, whether a hill hides the Moon, belongs to photo planning.

## 13. Easier every day (24 December)

A look at the site through the eyes of someone who opens it for the first time, or for the tenth, gave
a list of ten things that got in the way. All ten are fixed: it remembers your place, a stray tap on
the map can be undone, the times shown are the next ones, the Moon card speaks in words before numbers,
the credits no longer hide the map, and there is a Share button. On a phone, the answer is on the map
before you open anything. [Screenshots](screenshots/everyday/)

## 14. Smooth in the hand (26 December)

Most people will use the site on a phone, so this round looked only at how it feels there. The Moon
shows up in about half the time on a slow connection, and the time slider follows the finger even on a
simulated cheap phone. The Moon glides to a new time, the clouds of one hour melt into the next, and
cards slide in and leave with a swipe. Back closes what is open instead of leaving the site. A double
tap zooms, buttons are easier to hit, the map runs under the iPhone's notch, and the Moon stays clear of
the cards and labels.

The browser tests now also run in WebKit, the engine of every browser on an iPhone, which found problems
in the tests but none in the site. The font changed to Jersey, a pixel font.
[Screenshots](screenshots/smooth/)

A link shared in a chat now comes with a picture, a plain crescent Moon in pixels.
[The picture](../public/thumbnail.png)

## 15. A picture instead of an arrow (27 December)

The verdict had an arrow, green, amber or red. It said yes or no, not why. A small picture now takes its
place and shows what you would see: the Moon in a clear sky, near the horizon, behind some clouds, through
thin clouds or in fog, a covered sky, rain, snow, a storm, or the Moon under the ground, behind a
mountain or too thin. It follows the time of day, and the Moon in it is lit as it is at that moment. A
thin ring keeps the green, amber or red. A pixel version, to match the font, was tried and dropped: at that
size the shape of the Moon was lost.

The pictures also showed two gaps in the rules. Fog wasn't looked at, and thin high clouds counted like
thick ones. The verdict now names both, and the next good time waits for fog to lift. Rain, snow, storm
and fog come from the weather code of the same forecast. [Screenshots](screenshots/pictures/)

## 16. The map turns with you (27 December)

With the compass on, the map now turns the way the phone points, so the Moon on the map and the Moon in
the sky are on the same side. Turn until it is straight up on the screen, and look ahead. Everything on the
map turns along: the lines, the clouds, the moonlight and the N that marks north. A finger on the map comes
first, and north is up again once the compass is off.

Building it brought an old mistake to light: raise the phone high, as one does for a high Moon, and
the direction jumped to the opposite side. It holds now, in every way the tests can imitate.

On the map, a Moon below the horizon is a dotted outline. Its lit shape comes back when it rises, also while
you move the Moon by hand. [Screenshots](screenshots/compass/)

## 17. The time on the map (27 December)

The date and the time used to wait behind a button. They now lie on the map itself, as two tapes without
an end: pull the days or the hours under the mark in the middle, or tap them for an exact one. Every day
shows its Moon, and the line under the hours is solid while the Moon is up and dotted while it is down.
"Now" appears as soon as you leave the present.

Three ideas were drawn first and tried in a browser, for the time, for the card that changes the place, and
for the loading. In the chosen ones the place's button itself grows into its card and shrinks back with the
new name on it, and More info opens the same way. It holds the verdict, the graph and the weather, on every
screen: whoever arrives sees the map alone. Behind an open card the map blurs a little. Hold the time slider
and it turns sharp, because the map is then what you look at.

While something loads, a small Moon in pixels goes through its phases, and when the map is there it flies to
its place on it. The last places you chose are at hand in the place card, kept only in your browser.
[Screenshots](screenshots/tapes/)

Then it was tried on a phone, a tablet and a laptop. On the two wide screens the place was too far from the
date and the time, so it now stands right above them, and its card spreads up from there. The place and its
card lost their box on every screen: only a soft dark glow stays behind the words. More info no longer moves
a wide map, and as the time slides its words fade into the next ones while the card changes height gently.

## 18. The sunset on the hours (28 December)

A full Moon is best when it rises as the Sun sets, so the hours now show the sunset, in orange. The hours
moved above the days and got a small sky: the Sun's path, warm until it sets, the Moon's path, solid while
the Moon is up and dotted while it is down, and the Moon itself where it stands at that moment.

Press "Sunset" and the time stays at the sunset. Slide the days and every evening comes at its own sunset,
whichever Moon goes with it. Pull the hours a little and it stays as long before or after: "22 min after
sunset". Pull them far, or press it again, and the time is free. Two layouts were drawn first; the one with
the sky won.

Sliding now makes a soft tick at every hour and every day, and a light vibration on phones that allow it.
Both have a switch in the settings. [Screenshots](screenshots/tapes/)

## Next

Photo planning: when will the Moon stand behind a landmark, or clear the ridge?
