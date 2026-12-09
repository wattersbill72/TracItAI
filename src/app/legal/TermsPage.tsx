import LegalPage, { type LegalSection } from './LegalPage'
import { LEGAL_CONTACT_EMAIL, LEGAL_GOVERNING_LAW, LEGAL_UPDATED } from './content'

const sections: LegalSection[] = [
  {
    id: 'access',
    heading: 'Access',
    body: (
      <p>
        TracItAI is available by invitation. You must provide accurate registration details, keep your password confidential and
        are responsible for activity on your account.
      </p>
    ),
  },
  {
    id: 'use',
    heading: 'Acceptable use',
    body: (
      <p>
        Use the service for your own golf analysis. Do not attempt to access other users' data, probe or disrupt the service,
        upload unlawful content or video of people who have not agreed to be recorded, or resell access.
      </p>
    ),
  },
  {
    id: 'content',
    heading: 'Your content',
    body: (
      <p>
        You own the rounds, clips, audio and notes you upload. You grant us a limited licence to store and process them, including
        with the providers named in our Privacy Policy, solely to operate the service for you. You confirm you have the right to
        upload what you submit.
      </p>
    ),
  },
  {
    id: 'ai',
    heading: 'Analysis and AI output',
    body: (
      <p>
        Swing analysis, ball tracing, strokes gained and insights are automated estimates. They can be inaccurate and are not
        professional coaching or medical advice. Verify anything important before relying on it.
      </p>
    ),
  },
  {
    id: 'availability',
    heading: 'Availability and changes',
    body: (
      <p>
        We aim for reliable service but do not guarantee uninterrupted availability. We may change or remove features, and we will
        try to give notice of changes that materially affect you.
      </p>
    ),
  },
  {
    id: 'termination',
    heading: 'Termination',
    body: (
      <p>
        You can stop using the service and request account deletion at any time. We may suspend or end access for breach of these
        terms or to protect the service or other users.
      </p>
    ),
  },
  {
    id: 'liability',
    heading: 'Disclaimer and liability',
    body: (
      <p>
        The service is provided as is, without warranties of any kind to the extent the law allows. To the extent the law allows,
        our total liability for any claim is limited to the amount you paid us in the twelve months before the claim, and we are
        not liable for indirect or consequential loss, including loss of data.
      </p>
    ),
  },
  {
    id: 'law',
    heading: 'Governing law and contact',
    body: (
      <p>
        These terms are governed by the laws of {LEGAL_GOVERNING_LAW}. Questions: {LEGAL_CONTACT_EMAIL}.
      </p>
    ),
  },
]

export default function TermsPage() {
  return <LegalPage title="Terms of Service" updated={LEGAL_UPDATED} sections={sections} />
}
