import { APP } from '../../app.config';

/** The privacy page. Shown in setup and in Settings. */
export function PrivacyText() {
  return (
    <div class="text">
      <p>{APP.name} has no account and no server. Your key, your progress and your saved videos stay in this browser. Everything you choose stays on this device.</p>
      <h3>What goes to YouTube</h3>
      <p>The app asks YouTube for video details, using your own key. When you search all of YouTube, look for teachers or follow a topic, the words go to YouTube too. Videos play in YouTube's own player, and pictures come from YouTube. YouTube can collect data about this, such as your internet address and what you watch.</p>
      <h3>What is kept, and for how long</h3>
      <p>Video details from YouTube are refreshed or deleted within 30 days. Your own choices are kept until you delete them.</p>
      <h3>Backup file</h3>
      <p>A backup is a file that only you have. It holds your subjects, courses, progress and choices, but not your key.</p>
      <h3>Deleting everything</h3>
      <p>Clear this website's data in your browser's settings. This deletes your key, progress and saved videos.</p>
      <p>
        By using YouTube videos here, you also agree to the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube Terms of Service</a>. Google explains how it uses data in the <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a>.
      </p>
    </div>
  );
}
