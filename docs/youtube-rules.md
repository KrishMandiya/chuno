# How Chuno follows YouTube's rules

Checked on 25 December 2026 against YouTube's [Developer Policies](https://developers.google.com/youtube/terms/developer-policies),
[Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality) and
[Branding Guidelines](https://developers.google.com/youtube/terms/branding-guidelines). This is a careful reading, not legal advice.

| Rule | In the app |
|---|---|
| Agree to a privacy page before use; it can always be opened | Setup, part 1. Settings, Privacy |
| Link YouTube's terms and Google's privacy policy, name YouTube API Services, adverts, cookies, and a contact | Privacy page |
| A way to delete stored data, which says that YouTube's own data stays | Settings, Delete my data |
| Details of videos are refreshed or deleted within 30 days | Refreshed after 25 days, deleted after 30 (`src/sync/update.ts`, `src/store/db.ts`) |
| No copies of videos, no offline playing, no playing in the background | Videos only play in YouTube's player on the open screen |
| Nothing covers or changes the player, its links or its adverts; at least 200 x 200 | `src/player/player.ts`, `src/ui/style.css` |
| A video starts only when the person asks for it | Tap to play. The next Short starts after a tap on Next |
| The player knows which website shows it | `referrer` in `index.html` |
| Name YouTube wherever its videos are shown | "Videos and pictures from YouTube" above every list |
| Look up if a video is made for kids, and do not track its viewers | `madeForKids` chooses YouTube's privacy-enhanced player. Chuno itself never tracks |
| No numbers made out of YouTube's data | Teachers have words such as "Many of their new videos fit", marked as Chuno's guess |
| Show what YouTube gives without changing it | The full description is shown word for word. "Files and links" is a list from it. Descriptions are not saved |
| Say what the app leaves out, and that YouTube did not decide that | Under the results of a search |
| Never put a key into open code or share it | The key stays in the browser. `scripts/publish.mjs` looks for keys before every release |
| Not a copy of YouTube: it must add something of its own | Learning steps, chosen lessons, courses, no endless suggestions |
| No YouTube name or logo in the app's own name | Chuno |

## Before many people use it

- **The logo.** YouTube recommends its "developed with YouTube" logo next to its content. The app names YouTube in words, which is a
  brand feature too. Add the logo before a public launch.
- **One project for each app.** YouTube expects one project and one key for one app. Now everybody uses an own key in an own project.
  That suits a few people. For a public launch, use one shared list of videos and [ask YouTube for a check](https://support.google.com/youtube/contact/yt_api_form).
