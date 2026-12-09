import LegalPage, { type LegalSection } from './LegalPage'
import { LEGAL_CONTACT_EMAIL, LEGAL_UPDATED } from './content'

const sections: LegalSection[] = [
  {
    id: 'collect',
    heading: 'What we collect',
    body: (
      <>
        <p>Account data: name, email address and a hashed password.</p>
        <p>Golf data you enter or import: courses, rounds, shots, clubs, tags, notes and practice sessions.</p>
        <p>
          Media: GoPro video clips you upload, the audio track of those clips, and the text transcribed from it. Clip metadata
          such as capture time and location may be read from the file to place shots on a hole.
        </p>
        <p>Usage data: first-party events such as page views and feature use, used to run and improve the service.</p>
      </>
    ),
  },
  {
    id: 'use',
    heading: 'How we use it',
    body: (
      <p>
        We use your data to provide the service: transcribing your voice notes, extracting shot details, analysing swing and ball
        flight, calculating strokes gained and producing trends and coaching insights. We do not sell your data and we do not use
        it for advertising.
      </p>
    ),
  },
  {
    id: 'processors',
    heading: 'Who processes it for us',
    body: (
      <>
        <p>We use these providers to run TracItAI. Each receives only what its function needs.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Vercel: hosting, and storage of video clips (Vercel Blob).</li>
          <li>Neon: the database holding your account and golf data.</li>
          <li>Amazon Web Services: speech transcription (Transcribe) and language analysis (Bedrock).</li>
          <li>Modal: computer-vision processing of video clips.</li>
          <li>Resend: transactional email such as invitations and password resets.</li>
          <li>Golf Intelligence: course data lookups. Your personal data is not sent to this provider.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'ai',
    heading: 'Automated analysis',
    body: (
      <p>
        Transcripts and shot descriptions are processed by AI models to extract shot details and write insights. Outputs can be
        wrong. You can review and correct them in the app.
      </p>
    ),
  },
  {
    id: 'retention',
    heading: 'How long we keep it',
    body: (
      <p>
        We keep your account, golf data and clips while your account is active. When you delete a session or clip, it is removed
        from your view immediately and from our storage as part of routine clean-up. When your account is deleted, your data is
        deleted with it, except where the law requires us to keep a record.
      </p>
    ),
  },
  {
    id: 'rights',
    heading: 'Your choices and deletion',
    body: (
      <p>
        You can edit or delete your rounds, sessions and shots in the app. To delete your account, use the request in Settings, or
        email {LEGAL_CONTACT_EMAIL}. Depending on where you live, you may also have rights to access, correct or export your data;
        email us and we will respond.
      </p>
    ),
  },
  {
    id: 'security',
    heading: 'Security',
    body: (
      <p>
        Passwords are hashed, sessions use short-lived tokens in secure cookies, and every record is scoped to your account. No
        system is perfectly secure; we will notify affected users of a breach as the law requires.
      </p>
    ),
  },
  {
    id: 'cookies',
    heading: 'Cookies',
    body: <p>We use cookies only to keep you signed in. We do not use advertising or third-party tracking cookies.</p>,
  },
  {
    id: 'children',
    heading: 'Children',
    body: <p>TracItAI is not directed to children under 13 and we do not knowingly collect their data.</p>,
  },
  {
    id: 'changes',
    heading: 'Changes and contact',
    body: (
      <p>
        We will post changes here and update the date above. Questions: {LEGAL_CONTACT_EMAIL}.
      </p>
    ),
  },
]

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" updated={LEGAL_UPDATED} sections={sections} />
}
