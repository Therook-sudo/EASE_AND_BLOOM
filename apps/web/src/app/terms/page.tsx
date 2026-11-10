import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, Section, Rule, Email } from '../../components/legal/LegalPage';

export const metadata: Metadata = {
  title: 'Terms of Service · Ease & Bloom',
  description: 'The agreement between you and Ease & Bloom, including our Code of Conduct.',
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <Section n={1} title="Welcome to Ease & Bloom">
        <p>
          Ease &amp; Bloom is a community app where women can talk openly about health, wellness and real life without
          judgment. By creating an account or using the app, you agree to these Terms and to our{' '}
          <Link href="/privacy" className="text-[#E0399B] underline">Privacy Policy</Link>. If you do not agree, please do
          not use the app.
        </p>
        <p>
          We are a community, not a medical service. Nothing on Ease &amp; Bloom replaces advice from a doctor, nurse,
          therapist or other qualified professional.
        </p>
      </Section>

      <Section n={2} title="Who can join">
        <p>
          Ease &amp; Bloom is a space centering women&apos;s experiences. It is open to women and non-binary people who want a
          kind, honest and safe place to share and learn.
        </p>
        <p>
          You must be 18 or older to create an account. By joining, you confirm that you are at least 18. If we learn
          that an account belongs to someone under 18, we will close it and delete its data.
        </p>
        <p>
          We do not decide who belongs based on photos, voice, name or appearance. We never ask for ID documents, selfies
          or face scans to join. Membership is kept safe through how people behave, as explained below.
        </p>
      </Section>

      <Section n={3} title="How joining works">
        <p>You can sign up with your Google account, or with your email address and a password.</p>
        <p>
          If an account shows signs of risk, such as reports from other members, sending many messages in a short time, or
          a brand new account trying to reach private spaces, a moderator may ask for a short live video or voice chat
          before the account can continue. These chats are never recorded. Most members will never be asked for one.
        </p>
      </Section>

      <Section n={4} title="Your account">
        <p>
          Please keep your sign-in details private and tell us right away at <Email /> if you think someone else is using
          your account. You are responsible for what happens on your account. You may use a username that is not your real
          name, and we encourage you to protect your privacy that way. You may not pretend to be another person or
          organisation.
        </p>
      </Section>

      <Section n={5} title="Our Code of Conduct">
        <p>
          Ease &amp; Bloom works because everyone looks after the space together. These rules apply to every member in the
          same way, including our team.
        </p>
        <Rule title="Be kind.">
          Disagree with ideas, never attack the person. No harassment, bullying, name-calling, threats or hate of any
          kind, including about someone&apos;s body, health, background, religion, sexuality or gender.
        </Rule>
        <Rule title="Keep it safe.">
          Do not share false or dangerous health claims, push people away from medical care, or sell products, treatments
          or services. Do not post sexual content, graphic violence, or content that encourages self-harm or disordered
          eating.
        </Rule>
        <Rule title="Respect privacy.">
          What is shared in Ease &amp; Bloom stays in Ease &amp; Bloom. Do not screenshot, copy or share other members&apos;
          posts or messages outside the app, and never share anyone&apos;s personal details without their permission.
        </Rule>
        <Rule title="Be real.">
          Do not use fake accounts, spam, or try to get around a ban. Do not join to watch, mock or collect information
          about members.
        </Rule>
        <Rule title="Respect messages.">
          You can only message someone after they accept your follow request. If someone does not accept or asks you to
          stop, stop.
        </Rule>
      </Section>

      <Section n={6} title="How we moderate">
        <p>
          Our moderators are real people on the Ease &amp; Bloom team. They read reports, keep an eye on the community and
          step in when something breaks these rules. We look at what a post says and how it is used, not at single words,
          so you can talk about your body and your health in plain language.
        </p>
        <p>
          If you share that you are struggling or in pain, we will not delete it automatically. A real person on our team
          may reach out to you with care and point you to support.
        </p>
        <p>Moderators can make mistakes too, which is why every removal can be appealed (see section 8).</p>
      </Section>

      <Section n={7} title="When rules are broken">
        <p>
          Depending on how serious it is, we may remove a post, send a warning, limit what an account can do, pause it, or
          remove it. Serious harm, such as threats, sharing private images, or targeting members, can lead to removal
          straight away.
        </p>
        <p>
          We only act because of behavior, never because of who someone is or how they look. We keep a private record of
          every removal: the date, the rule broken, the evidence, and who made the decision. This helps us stay fair and
          consistent.
        </p>
      </Section>

      <Section n={8} title="Appeals">
        <p>
          If your post or account is removed and you think we got it wrong, email <Email /> with the subject
          &quot;Appeal&quot;. Tell us your username and why you think the decision was a mistake. A person who did not make the
          first decision will review it, and we aim to reply within 5 working days. Every appeal is handled politely and
          in private.
        </p>
      </Section>

      <Section n={9} title="Reporting">
        <p>
          If you see something that breaks these rules, please use the report button on the post, profile or message.
          Reports are private, and we never tell the person who reported them.
        </p>
      </Section>

      <Section n={10} title="Your content">
        <p>
          What you post belongs to you. By posting, you give Ease &amp; Bloom permission to show your content inside the app
          so the community can see it, and to keep it as long as your account is active or as our Privacy Policy explains.
          We will never use your posts in our marketing, podcast or social media without asking you first. You can delete
          your posts at any time.
        </p>
        <p>Please only post things you have the right to share.</p>
      </Section>

      <Section n={11} title="Health information and emergencies">
        <p>
          Members share their own experiences, and those experiences are not medical advice. Always speak to a qualified
          health professional about your own health.
        </p>
        <p>
          Ease &amp; Bloom is not an emergency service. If you or someone else is in danger or needs urgent help, please
          contact your local emergency number or go to the nearest hospital. In Nigeria you can call{' '}
          <a href="tel:112" className="text-[#E0399B] underline font-semibold">112</a>.
        </p>
      </Section>

      <Section n={12} title="Our responsibilities and limits">
        <p>
          We work hard to keep Ease &amp; Bloom safe, but we cannot check everything members post or promise the app will
          always be available or free of errors. We are not responsible for what members say or do, or for decisions you
          make based on content in the app. As far as the law allows, we are not liable for indirect losses that come from
          using the app. Nothing in these Terms takes away rights you have under the law.
        </p>
      </Section>

      <Section n={13} title="Leaving Ease & Bloom">
        <p>
          You can delete your account at any time in your settings or by emailing us. We may also close accounts that
          break these Terms, as explained above. What happens to your data when you leave is set out in the{' '}
          <Link href="/privacy" className="text-[#E0399B] underline">Privacy Policy</Link>.
        </p>
      </Section>

      <Section n={14} title="Changes to these Terms">
        <p>
          If we make important changes, we will tell you in the app or by email before they take effect. If you keep using
          Ease &amp; Bloom after that, it means you accept the new Terms.
        </p>
      </Section>

      <Section n={15} title="The law that applies">
        <p>
          These Terms are governed by the laws of the Federal Republic of Nigeria. If something goes wrong, please talk to
          us first at <Email />. We would always rather fix it together.
        </p>
      </Section>

      <Section n={16} title="Contact">
        <p>
          Email: <Email />. Website:{' '}
          <a href="https://easeandbloom.org" className="text-[#E0399B] underline">easeandbloom.org</a>.
        </p>
      </Section>
    </LegalPage>
  );
}
