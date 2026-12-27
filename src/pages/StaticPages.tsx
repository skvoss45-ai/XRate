import React, { useState } from 'react';
import { HelpCircle, Mail, Send, Shield, Wrench } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { useApp } from '../context/AppContext';
import { submitContactMessage } from '../lib/db';
import { getFriendlyErrorMessage } from '../lib/firebase';

export const MaintenanceScreen: React.FC = () => {
  const { siteSettings, openAuthPrompt, firebaseUser } = useApp();
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] dark:bg-[#0B0E17] p-6">
      <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-8 text-center shadow-sm">
        <div className="mx-auto h-14 w-14 rounded-2xl xr-gradient text-white flex items-center justify-center">
          <Wrench className="h-7 w-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-extrabold text-[#101323] dark:text-white">
          {siteSettings.brandName} is updating
        </h1>
        <p className="mt-2 text-sm text-[#525B72] dark:text-slate-400">
          Scheduled maintenance is currently in progress. Please check back shortly.
        </p>
        {!firebaseUser && (
          <button
            type="button"
            onClick={openAuthPrompt}
            className="mt-6 rounded-xl border border-[#E5E8F0] dark:border-[#232A40] px-4 py-2 text-xs font-semibold text-[#525B72] hover:bg-slate-50"
          >
            Owner Sign In
          </button>
        )}
      </div>
    </div>
  );
};

export const AboutPage: React.FC = () => {
  const { siteSettings, navigate } = useApp();
  return (
    <div className="max-w-3xl space-y-6">
      <BackButton />
      <h1 className="font-display text-3xl font-extrabold text-[#101323] dark:text-white">
        About {siteSettings.brandName} (এক্স রেট)
      </h1>
      <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-4 text-sm leading-relaxed text-[#4B5565] dark:text-slate-300">
        <p>
          <strong>X Rate</strong> is a modern browser gaming platform founded by <strong>{siteSettings.founderProfile?.name || 'SAHED'}</strong> ({siteSettings.founderProfile?.role || 'Founder & Creator of X RATE'}), designed to showcase creative HTML5 games, WebGL worlds, and interactive experiences built by independent creators and AI development platforms including Google AI Studio, Claude, Gemini, ChatGPT, and Replit.
        </p>
        <p>
          Every listing is organized into clear categories, backed by honest community ratings and written reviews, and monitored using real session heartbeats rather than inflated vanity counters.
        </p>
        <div className="pt-2 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate({ page: 'games' })}
            className="rounded-xl xr-gradient px-5 py-2.5 text-sm font-semibold text-white"
          >
            Explore the Catalog
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'founder' })}
            className="rounded-xl border border-[#DDD6FE] dark:border-[#4C1D95] bg-purple-50 dark:bg-purple-950/35 px-5 py-2.5 text-sm font-bold text-[#6D28D9] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/40 transition"
          >
            Meet {siteSettings.founderProfile?.name || 'SAHED'} (Founder)
          </button>
        </div>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { siteSettings, firebaseUser, publicProfile, privateProfile, openAuthPrompt, showToast } = useApp();
  const [name, setName] = useState(publicProfile?.displayName ?? '');
  const [email, setEmail] = useState(privateProfile?.email ?? firebaseUser?.email ?? '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      openAuthPrompt();
      return;
    }
    setSending(true);
    try {
      await submitContactMessage({
        userId: firebaseUser.uid,
        name: name || 'Player',
        email: email || firebaseUser.email || '',
        subject,
        message,
      });
      setSubject('');
      setMessage('');
      showToast('Message sent to the X Rate team.', 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not send message.'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-2">
        <BackButton />
        <h1 className="font-display text-3xl font-extrabold text-[#101323] dark:text-white">
          Contact Us
        </h1>
        <p className="mt-1 text-sm text-[#525B72] dark:text-slate-400">
          Have a question, game submission inquiry, or bug report? Reach us directly.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-[#525B72]">Name</label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm outline-none focus:border-[var(--xr-primary)]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#525B72]">Email</label>
            <input
              type="email"
              required
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm outline-none focus:border-[var(--xr-primary)]"
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#525B72]">Subject</label>
          <input
            type="text"
            required
            maxLength={120}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm outline-none focus:border-[var(--xr-primary)]"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-[#525B72]">Message</label>
          <textarea
            rows={5}
            required
            minLength={5}
            maxLength={1500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm outline-none focus:border-[var(--xr-primary)] resize-none"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
            <Mail className="h-3.5 w-3.5" /> {siteSettings.contactEmail}
          </span>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 rounded-xl xr-gradient px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {firebaseUser ? (sending ? 'Sending...' : 'Send Message') : 'Sign In & Send'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const HelpPage: React.FC = () => (
  <div className="max-w-3xl space-y-6">
    <BackButton />
    <h1 className="font-display text-3xl font-extrabold text-[#101323] dark:text-white flex items-center gap-2.5">
      <HelpCircle className="h-7 w-7 text-[var(--xr-primary)]" /> Help &amp; Support
    </h1>
    <div className="space-y-3">
      {[
        {
          q: 'How do I play HTML5 games on X Rate?',
          a: 'Open any playable game card and click Play Now. Games launch inside the dedicated X Rate player with fullscreen mode, restart controls, and touch support on phones.',
        },
        {
          q: 'Can I challenge my friends to beat my score?',
          a: 'Yes! On any game page or inside the game player, tap the Challenge Friends button to share a direct game link on WhatsApp, Facebook, Telegram, or copy it.',
        },
        {
          q: 'Why do I need to sign in to like or rate games?',
          a: 'Requiring verified sign-in prevents duplicate likes, spam ratings, and protects authentic community scores.',
        },
        {
          q: 'How do I install X Rate as an app on my phone?',
          a: 'On Android Chrome tap Install X Rate when prompted, or on iPhone Safari tap Share and choose Add to Home Screen.',
        },
      ].map((faq) => (
        <div
          key={faq.q}
          className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5"
        >
          <h2 className="font-display text-base font-bold text-[#101323] dark:text-white">{faq.q}</h2>
          <p className="mt-1.5 text-sm text-[#525B72] dark:text-slate-300 leading-relaxed">{faq.a}</p>
        </div>
      ))}
    </div>
  </div>
);

export const PrivacyPage: React.FC = () => (
  <div className="max-w-3xl space-y-5">
    <BackButton />
    <h1 className="font-display text-3xl font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
      <Shield className="h-7 w-7 text-[var(--xr-primary)]" /> Privacy Policy
    </h1>
    <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-4 text-sm text-[#4B5565] dark:text-slate-300 leading-relaxed">
      <p>X Rate collects only the account details needed for authentication, saved favorites, play history, ratings, and moderation.</p>
      <p>Private user information such as email addresses and notification preferences is strictly isolated from public profiles and never displayed to other visitors.</p>
      <p>Active player counters rely on short-lived session heartbeats that expire automatically when you exit a game.</p>
    </div>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="max-w-3xl space-y-5">
    <BackButton />
    <h1 className="font-display text-3xl font-extrabold text-[#101323] dark:text-white">
      Terms of Service
    </h1>
    <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-4 text-sm text-[#4B5565] dark:text-slate-300 leading-relaxed">
      <p>By using X Rate you agree to keep community reviews respectful, avoid spam or abusive content, and refrain from attempting to manipulate ratings, likes, or active player statistics.</p>
      <p>External game links are provided as-is; enjoy instant browser play responsibly and respect community guidelines.</p>
      <p>Moderators and administrators may hide violating reviews or suspend accounts that breach platform guidelines.</p>
    </div>
  </div>
);

export const NotFoundPage: React.FC = () => {
  const { navigate } = useApp();
  return (
    <div className="max-w-lg mx-auto my-12 rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-10 text-center">
      <p className="font-mono-num text-5xl font-extrabold xr-gradient-text">404</p>
      <h1 className="mt-3 font-display text-2xl font-bold text-[#101323] dark:text-white">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-[#525B72] dark:text-slate-400">
        The page you requested does not exist on X Rate.
      </p>
      <button
        type="button"
        onClick={() => navigate({ page: 'home' })}
        className="mt-6 rounded-xl xr-gradient px-5 py-2.5 text-sm font-semibold text-white"
      >
        Return Home
      </button>
    </div>
  );
};
