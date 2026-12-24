# Get your free YouTube key

You need a Google account. You should not need a card or a paid plan. If Google offers
a free trial that asks for a card, skip it.

**Never paste the key in a chat, a screenshot or GitHub.**

1. **Create a project.** Open <https://console.cloud.google.com/projectcreate> and sign
   in. Read and accept Google's terms if you agree. Name it `focus-feed` and press
   **Create**.
2. **Turn on YouTube.** Open
   <https://console.cloud.google.com/apis/library/youtube.googleapis.com>. Check that
   `focus-feed` is chosen at the top, then press **Enable**.
3. **Create the key.** Open <https://console.cloud.google.com/apis/credentials>. Press
   **Create credentials**, then **API key**.
4. **Limit the key,** so nobody else can use it:
   - Leave the service account option off.
   - Under **API restrictions**, choose only **YouTube Data API v3**.
   - Under **Application restrictions**, choose **Websites** and add
     `http://localhost:5190/*`
   - Save. Google can take a few minutes to apply this.
5. **Copy the key** and paste it into the test page. Press **Run the tests**.

Button names can change a little over time.

## If it doesn't work

| Message | What to do |
|---|---|
| This key is not valid | Copy the whole key again |
| The key does not allow this page | Check the website address in step 4, including `/*` |
| YouTube Data API v3 is not turned on | Repeat step 2 with the right project, then wait a few minutes |
| The key does not allow YouTube Data API v3 | Check API restrictions in step 4 |
| Today's limit is finished | Try again after it resets, in the early afternoon India time |

If you ever share the key by mistake, delete it on the Credentials page and make a
new one.
