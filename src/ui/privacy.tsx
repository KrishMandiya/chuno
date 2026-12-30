import { APP } from '../../app.config';

const Out = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noopener">{children}</a>;

/** The privacy page. Shown in setup and in Settings. What it must say is listed in docs/youtube-rules.md. */
export function PrivacyText() {
  return (
    <div class="text">
      <p>{APP.name} has no account and no server. Your key, your progress, your History, your notes and your saved videos stay in this browser. Everything you choose stays on this device.</p>
      <h3>What goes to YouTube</h3>
      <p>{APP.name} uses YouTube API Services. It asks YouTube for video details, using your own key. When you search all of YouTube, look for teachers, follow a topic or open a step with too few videos, the words go to YouTube too. Pictures come from YouTube.</p>
      <p>Links that a creator wrote under a video lead to other websites, which have their own rules. Nothing is opened before you tap it.</p>
      <p>Videos play in YouTube's own player. It can show ads, use cookies, and keep data in this browser. YouTube can collect data about this, such as your internet address and what you watch.</p>
      <h3>What is kept, and for how long</h3>
      <p>Video details from YouTube are refreshed or deleted within 30 days. Your own choices are kept until you delete them. You can clear your History in Saved.</p>
      <h3>Backup file</h3>
      <p>A backup is a file that only you have. It holds your subjects, courses, progress, History, notes and choices, but not your key.</p>
      <h3>Deleting everything</h3>
      <p>In Settings, tap Delete my data. It deletes your key, progress, History, notes and saved videos on this device. It does not change what YouTube keeps.</p>
      <h3>Questions</h3>
      <p>Write to the maker of the app on <Out to={`${APP.code}/issues`}>GitHub</Out>. Everybody can read what you write there. {APP.name} is not made or approved by YouTube or Google.</p>
      <p>
        By using YouTube videos here, you also agree to the <Out to="https://www.youtube.com/t/terms">YouTube Terms of Service</Out>. Google explains how it uses data in the <Out to="https://policies.google.com/privacy">Google Privacy Policy</Out>.
      </p>
    </div>
  );
}
