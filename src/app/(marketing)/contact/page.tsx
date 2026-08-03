'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Building2, CheckCircle2, Mail, MessageSquare, Send } from 'lucide-react';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { useUiStore } from '@/lib/store/ui';

const CATEGORIES = [
  { value: 'support', label: 'Product support' },
  { value: 'sales', label: 'Sales and institutional enquiries' },
  { value: 'bug', label: 'Report a bug' },
  { value: 'feature', label: 'Feature request' },
  { value: 'other', label: 'Something else' },
];

export default function ContactPage() {
  const toast = useUiStore((s) => s.toast);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!name.trim()) return setError('Enter your name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (!subject.trim()) return setError('Enter a subject.');
    if (message.trim().length < 20) return setError('Please provide at least 20 characters so we can help properly.');

    setLoading(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), category, subject: subject.trim(), message: message.trim() }),
      });
      if (!res.ok) throw new Error('Request failed');
      setSent(true);
      toast({ title: 'Message received', description: 'We will respond to your enquiry shortly.', variant: 'success' });
    } catch {
      setError('Could not submit your message. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="mx-auto max-w-lg py-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--up)_40%,transparent)] bg-up-soft">
          <CheckCircle2 className="h-7 w-7 text-[var(--up)]" aria-hidden />
        </div>
        <h1 className="text-[24px] font-bold text-[var(--text-primary)]">Message received</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
          Thank you, {name.split(' ')[0]}. Your enquiry has been logged and appears in the administrator
          feedback console. In a production deployment this would also trigger an email acknowledgement.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/dashboard">
            <Button variant="primary" size="lg">Open the terminal</Button>
          </Link>
          <Button variant="secondary" size="lg" onClick={() => { setSent(false); setSubject(''); setMessage(''); }}>
            Send another message
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="mb-8 max-w-3xl">
        <Badge tone="accent" className="mb-3">Contact</Badge>
        <h1 className="text-[32px] font-bold leading-tight tracking-tight text-[var(--text-primary)]">
          Get in touch
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">
          Questions about the platform, institutional pricing, a bug you have hit, or a feature you need — this
          form routes to the right place.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="Send a message">
          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Your name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Morgan" autoComplete="name" />
              <Input label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            </div>

            <Select label="What is this about?" value={category} onChange={(e) => setCategory(e.target.value)} options={CATEGORIES} />

            <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Brief summary of your enquiry" />

            <Textarea
              label="Message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us what you need. The more specific you are, the more useful our response will be."
              rows={6}
              hint={`${message.trim().length} characters — minimum 20`}
            />

            {error && (
              <p role="alert" className="rounded border border-[color-mix(in_srgb,var(--down)_40%,transparent)] bg-down-soft px-2.5 py-2 text-[11.5px] text-down">
                {error}
              </p>
            )}

            <Button type="submit" variant="primary" size="lg" loading={loading} leftIcon={<Send className="h-3.5 w-3.5" />}>
              Send message
            </Button>
          </form>
        </Panel>

        <aside className="space-y-3">
          <Panel title="Direct channels" icon={<Mail className="h-3.5 w-3.5" />}>
            <ul className="space-y-3 text-[12px]">
              {[
                ['Product support', 'support@finspherepro.io', 'Response within one business day'],
                ['Sales & institutional', 'sales@finspherepro.io', 'For multi-seat and white-label enquiries'],
                ['Security disclosure', 'security@finspherepro.io', 'Responsible disclosure welcomed'],
                ['Press', 'press@finspherepro.io', 'Media and partnership enquiries'],
              ].map(([label, address, note]) => (
                <li key={label}>
                  <p className="font-semibold text-[var(--text-primary)]">{label}</p>
                  <p className="text-[var(--accent)]">{address}</p>
                  <p className="text-[10.5px] text-[var(--text-tertiary)]">{note}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-[var(--border-subtle)] pt-3 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
              Addresses are illustrative for this demonstration platform.
            </p>
          </Panel>

          <Panel title="Offices" icon={<Building2 className="h-3.5 w-3.5" />}>
            <ul className="space-y-2.5 text-[12px]">
              {[
                ['London', 'Level 24, 1 Finsbury Avenue, EC2M 2PF'],
                ['Mumbai', 'Nariman Point, Mumbai 400021'],
                ['New York', '200 Vesey Street, NY 10281'],
              ].map(([city, address]) => (
                <li key={city}>
                  <p className="font-semibold text-[var(--text-primary)]">{city}</p>
                  <p className="text-[10.5px] text-[var(--text-tertiary)]">{address}</p>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Before you write" icon={<MessageSquare className="h-3.5 w-3.5" />}>
            <p className="text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
              Many questions are answered in the{' '}
              <Link href="/#faq" className="text-[var(--accent)] hover:underline">FAQ</Link> or the{' '}
              <Link href="/about" className="text-[var(--accent)] hover:underline">About page</Link>, which
              explains how the market engine works and exactly which parts of the platform are simulated.
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
