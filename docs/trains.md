# Real trains in the window

Until this is set up, the trains follow a made-up timetable, and the window's panel says so.

1. Sign up at raildata.org.uk (free). Subscribe to a "Live Departure Board" product and accept its terms.
2. On that product's Specification page, copy the consumer key and the address.
3. Make a Netlify site from this repo. Add the key as `RDM_KEY` and the address, up to and including `GetDepartureBoard`, as `RDM_URL`.
4. Open `https://<the site>/api/trains`. You should see a list of trains. An `error` there says what is wrong.
5. Put that address in `data/trains.json` as `url`, and push.

One Netlify deploy is enough. The page itself can stay on GitHub Pages.

**Not tried yet:** the function was written without a key, so step 4 is its first real test. The time from each station to the viaduct (1 and 7 minutes) is an estimate. Trains that do not stop at Stockport will not show.
