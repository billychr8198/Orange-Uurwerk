# Oranje Uurwerk

*Build the Netherlands, one focused hour at a time.*

A Dutch focus timer game in the style of Pomofocus: 60 minutes of focus, 10-minute short breaks and a 40-minute long break (every time can be changed). Live at <https://billychr8198.github.io/Orange-Uurwerk/>.

Every full hour of focus gives you one card:

| Season | Level | Hours | Cards |
|---|---|---|---|
| 1 | 1 | 1–12 | Provinces, on an interactive map |
| 1 | 2 | 13–24 | Dutch icons |
| 1 | 3 | 25–36 | Dutch innovations |
| 2 | 4 | 37–48 | Legends and folklore |
| 2 | 5 | 49–60 | Delft Blue figurines |
| 2 | 6 | 61–72 | Mini Holland |
| 2 | 7 | 73–84 | Dutch masterpieces |

Season 1 also gives a Dutch gift every hour and makes the Netherlands the best country in the world to live in. Season 2 teaches one Dutch word every hour and starts Golden Age 2.0.

## Files

```
index.html              the page
css/style.css           all styling
js/data.js              provinces, icons, innovations, map shapes
js/season2.js           Season 2 card texts and the 48 Dutch words (easy to edit)
js/app.js               timer, storage, sound, game rules
js/ui.js                timer page, tasks, settings, card flip
js/views.js             map, collection rooms, Nederland report
js/cloud.js             accounts (the same Firebase project as The Magic of America)
js/link.js              the link with The Magic of America, today's rounds, account window
js/firebase-config.js   Firebase values, not secret
firestore.rules         rules for both sites, to paste into the Firebase console
assets/logo/            logo, app icons, share image
assets/img/             all pictures, each with a smaller -thumb version
assets/audio/           the Wilhelmus (instrumental)
assets/fonts/           Titan One and Figtree (SIL Open Font License)
```

There is no build step. GitHub Pages publishes the `main` branch as it is. When you change a file in `css/` or `js/`, raise the `?v=` number in `index.html` so browsers load the new version.

## Good to know

- The clock uses the real time, so it stays correct in background tabs and after sleep.
- Every focus round is kept with its real start and end time, and the hours are the sum of the rounds. Two tabs or two devices can never overwrite each other or count a round twice.
- With an account, everything is also saved in Firestore under `uurwerk/{uid}`. `firestore.rules` has to be published once in the Firebase console.
- [The Magic of America](https://billychr8198.github.io/magicamerica/) reads the rounds and puts them on its 2027 calendar. General Focus rounds are kept but not counted there. Finishing 84 hours gives 168 gems there, once.
- Progress is saved in the browser with `localStorage`. Settings has a backup button to move it to another device.
- Settings has "Show all cards" to look at everything without changing your progress.
