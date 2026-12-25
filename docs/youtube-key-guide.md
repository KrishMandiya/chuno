# Get your free YouTube key

It takes about ten minutes. A computer is easiest, but a phone works too. You need a Google
account. You should not need a card or a paid plan. If Google offers a free trial that asks
for a card, skip it.

**Never paste the key in a chat, a screenshot or GitHub. Everybody makes their own key.**

1. **Create a project.** Open <https://console.cloud.google.com/projectcreate> and sign
   in. Read and accept Google's terms if you agree. Name it `chuno` and press **Create**.
2. **Turn on YouTube.** Open
   <https://console.cloud.google.com/apis/library/youtube.googleapis.com>. Check that
   `chuno` is chosen at the top, then press **Enable**.
3. **Create the key.** Open <https://console.cloud.google.com/apis/credentials>. Press
   **Create credentials**, then **API key**.
4. **Limit the key,** so nobody else can use it:
   - Leave the service account option off.
   - Under **API restrictions**, choose only **YouTube Data API v3**.
   - Under **Application restrictions**, choose **Websites** and add the address of the
     app. The app shows it under "How do I get a key?". For the online app it is
     `https://krishmandiya.github.io/*`. Use the whole website, not one page: browsers only
     tell Google the website's address.
   - Save. Google can take a few minutes to apply this.
5. **Copy the key** and paste it into the app. Press **Check my key**.

Button names can change a little over time.

**Made the key on a computer?** Don't send it to your phone in a message. On the phone, open
the Credentials page from step 3, tap your key, press **Show key**, and copy it there.

## If it doesn't work

| Message | What to do |
|---|---|
| Your YouTube key does not work | Copy the whole key again |
| Your key does not allow this website | Check the website address in step 4, including `/*` |
| YouTube is not turned on for your key | Repeat step 2 with the right project, check API restrictions in step 4, then wait a few minutes |
| Today's YouTube limit is used up | Try again after it resets, in the early afternoon India time |

If you ever share the key by mistake, delete it on the Credentials page and make a
new one. Google can switch off a key that was not used for 90 days.
