import type { Metadata } from 'next';
import { LegalPage, Section, Email } from '../../components/legal/LegalPage';
import { CookieChoiceButton } from '../../components/consent/CookieChoiceButton';

export const metadata: Metadata = {
  title: 'Privacy Policy · Ease & Bloom',
  description: 'What Ease & Bloom collects, why, how long we keep it, and your rights.',
};

const RETENTION: [string, string][] = [
  ['Account details, profile, posts and messages', 'Until you delete them or your account, then removed from backups within 30 days'],
  ['Result of a live safety check (date and pass or fail only)', 'While your account is active'],
  ['Reports, removal records and appeals', '2 years after the decision, so we can show decisions were fair'],
  ['Technical and security logs', '90 days'],
  ['Accounts found to belong to someone under 18', 'Deleted as soon as we find out'],
];

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <Section n={1} title="Our promise in short">
        <p>
          We collect as little about you as we can. We never ask for ID documents, selfies or face scans, we never record
          video or voice checks, and we never sell your data or use what you share in the app for ads. This policy explains
          what we do collect and why.
        </p>
        <p>
          We follow the Nigeria Data Protection Act 2023 and the General Application and Implementation Directive (GAID)
          2025. For members in the European Union or European Economic Area, we also follow the General Data Protection
          Regulation (GDPR).
        </p>
      </Section>

      <Section n={2} title="What we collect">
        <p>
          To create your account, we collect your email address and the username you choose. If you sign up with email,
          we also store your password in a scrambled form that no one on our team can read. If you sign up with Google,
          Google shares your name, email address and profile picture with us, and we never see your Google password.
          Google&apos;s own privacy policy also applies to that sign-in. You may also add a profile photo, a short bio and
          pronouns if you want to.
        </p>
        <p>
          When you use the app, we store what you post, comment, react to and send in direct messages, along with the
          communities you join. If you report something or someone reports you, we keep that report. If you appeal a
          decision, we keep your appeal emails.
        </p>
        <p>
          For safety and to keep the app working, we collect basic technical data: your device type, browser, IP address,
          the time you sign in, and app error logs.
        </p>
        <p>
          If a moderator asks you for a short live video or voice chat, nothing from that chat is recorded or saved. We
          only note the date and whether the check was passed.
        </p>
        <p>
          We do not collect ID documents, selfies, face scans, voice recordings, your exact location, or payment details.
        </p>
      </Section>

      <Section n={3} title="Health and other sensitive information">
        <p>
          Many members talk about their periods, health, mental wellbeing or relationships. The law treats this as
          sensitive personal data. You choose what to share, and you never have to share health details to belong here.
        </p>
        <p>
          When you sign up, we ask for your clear consent to store and show the sensitive information you choose to post.
          You can withdraw that consent at any time by deleting the posts or your account. We will never use sensitive
          information to judge whether you can join.
        </p>
      </Section>

      <Section n={4} title="Why we use your data">
        <p>
          We use your data to run your account and show your posts to the community. This is needed to provide the service
          you signed up for.
        </p>
        <p>
          We use it to keep members safe: checking posts for harm, handling reports, recording removals and handling
          appeals. We do this because keeping the community safe is our legitimate interest and yours.
        </p>
        <p>
          We use your email to send account messages, such as sign-in links, safety notices and changes to these policies.
          We will only send newsletters or community updates if you choose to receive them, and you can stop them at any
          time.
        </p>
        <p>We may use your data where the law requires us to, for example to respond to a valid legal request.</p>
      </Section>

      <Section n={5} title="How moderation uses your data">
        <p>
          Moderation is done by real people on our team. Moderators can see posts, reported messages and the details in a
          report so they can decide what to do. They only look at private messages when a message has been reported.
        </p>
        <p>
          To help them, the app automatically checks new posts against a fixed list of words and phrases that can signal
          serious harm, such as threats, hate or someone in crisis. This check does not use AI. A post it catches may be
          held back until a moderator reviews it. If a post shows someone may be struggling, it stays visible and a person
          on our team is told so they can reach out. A person always makes the final decision about removing a post or
          account.
        </p>
        <p>
          Links in posts, replies, messages and bios are also checked automatically for signs of scams, such as
          look-alike bank addresses or shortened links. A link that looks unsafe isn&apos;t posted, and our team is told
          about it. For private messages, our team only sees the link, not the rest of the message.
        </p>
        <p>
          We do not use AI to check posts or make decisions about accounts. If we ever add tools like this, we will update
          this policy and tell you before we start.
        </p>
      </Section>

      <Section n={6} title="Who we share data with">
        <p>
          We do not sell or rent your data, and we never share your posts, messages, profile or health topics with
          advertisers. The only exception is the advert cookie described in section 12, which runs only if you allow it:
          on our website, easeandbloom.org, and on the app&apos;s welcome, sign-up and login pages before you sign in.
        </p>
        <p>
          We share only what is needed with service providers who help us run the app: Contabo to host the app and its
          data, Cloudflare to store photos you upload, and an email service to send sign-in and account
          emails. They may only use your data to provide their service to us.
        </p>
        <p>
          We may share information with the police or other authorities if the law requires it, or if we believe someone
          is in immediate danger.
        </p>
        <p>
          Other members can see your username, profile and anything you post in spaces they can access. Direct messages
          are only visible to the people in the conversation and, if a message is reported, to our moderators.
        </p>
      </Section>

      <Section n={7} title="Data stored outside Nigeria">
        <p>
          Some of our team and service providers are based outside Nigeria, including in the European Union. This means
          your data may be stored or viewed outside Nigeria. When this happens, we use providers in countries with strong
          data protection laws or put written safeguards in place. When you sign up, we also ask for your clear consent to
          these transfers, as Nigerian law requires.
        </p>
      </Section>

      <Section n={8} title="How long we keep your data">
        <p>We keep data only as long as we need it, then delete it.</p>
        <div className="overflow-hidden rounded-2xl border border-[#EBE5DF]">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#FAF7F5] text-[#2C2623]">
              <tr>
                <th className="px-3 py-2.5 font-bold w-1/2">Data</th>
                <th className="px-3 py-2.5 font-bold">How long we keep it</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE7]">
              {RETENTION.map(([data, how]) => (
                <tr key={data} className="align-top">
                  <td className="px-3 py-2.5 text-[#2C2623]">{data}</td>
                  <td className="px-3 py-2.5">{how}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section n={9} title="How we protect your data">
        <p>
          Your data is encrypted when it travels and when it is stored. Only a small number of trained team members can see
          private data, and only when they need to, for example to review a report. Passwords are stored in a scrambled
          form that cannot be read, even by our team. Please use a strong password that you do not use anywhere else.
        </p>
        <p>
          If a data breach puts your information at risk, we will tell the Nigeria Data Protection Commission within 72
          hours and tell you without delay if it could affect you.
        </p>
      </Section>

      <Section n={10} title="Your rights">
        <p>
          You can ask us at any time to show you the data we hold about you and give you a copy, correct anything that is
          wrong, delete your data, stop or limit how we use it, or send it to you in a format you can take elsewhere. You
          can withdraw any consent you gave, and object to how we use your data.
        </p>
        <p>
          To use any of these rights, email <Email />. We may ask you to confirm the request from the email linked to your
          account. We will reply within 30 days and will not charge you.
        </p>
        <p>
          If you are not happy with how we handle your data, please tell us first so we can fix it. You also have the right
          to complain to the Nigeria Data Protection Commission at{' '}
          <a href="https://ndpc.gov.ng" target="_blank" rel="noopener noreferrer" className="text-[#E0399B] underline">
            ndpc.gov.ng
          </a>
          . If you live in the European Union or European Economic Area, you can complain to the data protection authority
          in your country.
        </p>
      </Section>

      <Section n={11} title="Under 18s">
        <p>
          Ease &amp; Bloom is only for people aged 18 and over. We do not knowingly collect data from anyone under 18. If you
          believe someone under 18 has an account, please tell us and we will close it and delete their data.
        </p>
      </Section>

      <Section n={12} title="Cookies">
        <p>
          Inside the app we only use cookies and similar storage that are needed to keep you signed in and keep the app
          secure.
        </p>
        <p>
          <strong>Advert cookie (only with your permission).</strong> On our welcome, sign-up and login pages, and only
          before you sign in, we ask whether we may use the Meta (Facebook) Pixel. If you allow it, Meta learns that your
          browser visited those pages and, if you then sign up, that a new account was created. This helps us see which
          of our adverts bring new members. Meta may connect this to your Facebook or Instagram account under Meta&apos;s
          own privacy policy.
        </p>
        <p>
          It never runs once you are signed in, and it never sees your posts, replies, messages, communities, profile or
          any health topic. We have also switched off its automatic tracking of buttons, forms and in-app pages. If you
          say no, nothing is loaded. You can change your choice at any time:
        </p>
        <CookieChoiceButton />
        <p>
          <strong>Our website, easeandbloom.org.</strong> The website asks the same question before using the same Meta
          Pixel. If you allow it, Meta learns which website pages you visited and when you tap a button to join the app.
          When you go from the website to the app, we pass along the advert details from the link you arrived with (such
          as which advert it was), so we can tell which adverts lead to sign-ups. You can change your choice on the
          website at any time with the &quot;Cookie settings&quot; link at the bottom of every page. Your choice on the
          website and in the app are saved separately, so you may be asked in both places.
        </p>
      </Section>

      <Section n={13} title="Changes to this policy">
        <p>
          If we make important changes, we will tell you in the app or by email before they take effect. The date at the
          top shows when this policy was last updated.
        </p>
      </Section>

      <Section n={14} title="Contact us">
        <p>
          For any privacy question or request, email <Email />.
        </p>
      </Section>
    </LegalPage>
  );
}
