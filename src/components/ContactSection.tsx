import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Mail, MapPin, Send } from 'lucide-react';
import { submitContactInquiryInDb } from '../services/api';
import type { ContactDraft } from '../types/garage';

export function ContactSection() {
  const [draft, setDraft] = useState<ContactDraft>({
    fullName: '',
    cityArea: 'Chandrapur',
    topic: 'general',
    message: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.fullName.trim()) {
      setError('Please enter your name before submitting.');
      return;
    }
    if (draft.message.trim().length < 10) {
      setError('Please include a brief message (at least 10 characters).');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const result = await submitContactInquiryInDb(draft);
      setSubmittedId(result.inquiry.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save inquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contact-us"
      className="border-t border-slate-200 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#0F6E50]">
              Contact &amp; feedback
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#102A43] sm:text-4xl">
              Contact Us
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Have feedback on the Chandrapur launch or questions about listing a workshop? Send your inquiry directly below—it is logged securely for follow-up.
            </p>

            <div className="mt-8 space-y-4 border-t border-slate-200 pt-6 text-sm text-slate-700">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#168B66]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#102A43]">Launch Region</p>
                  <p className="text-slate-600">Chandrapur, Maharashtra, India</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#168B66]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#102A43]">Support Inbox</p>
                  <p className="text-slate-600">
                    All submitted inquiries are logged securely for follow-up.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8">
              {submittedId != null ? (
                <div className="py-6 text-center sm:py-8">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F0FAF6] text-[#168B66]">
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-2xl font-semibold text-[#102A43]">
                    Inquiry received
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                    Thank you, <strong>{draft.fullName}</strong>. Your message has been saved with reference <span className="font-mono">#{submittedId}</span>.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedId(null);
                      setDraft({
                        fullName: '',
                        cityArea: 'Chandrapur',
                        topic: 'general',
                        message: '',
                      });
                    }}
                    className="mt-6 min-h-[42px] whitespace-nowrap rounded-lg bg-[#102A43] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#193B5C]"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                        Full name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        value={draft.fullName}
                        onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                        placeholder="Your name"
                        className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-[#102A43] placeholder:text-slate-400 focus:border-[#168B66] focus:ring-2 focus:ring-[#168B66]/20 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-area" className="mb-1.5 block text-sm font-medium text-slate-700">
                        Area in Chandrapur
                      </label>
                      <input
                        id="contact-area"
                        type="text"
                        value={draft.cityArea}
                        onChange={(e) => setDraft({ ...draft, cityArea: e.target.value })}
                        placeholder="e.g., Civil Lines, Ballarpur Road"
                        className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-[#102A43] placeholder:text-slate-400 focus:border-[#168B66] focus:ring-2 focus:ring-[#168B66]/20 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-topic" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Topic
                    </label>
                    <select
                      id="contact-topic"
                      value={draft.topic}
                      onChange={(e) =>
                        setDraft({ ...draft, topic: e.target.value as ContactDraft['topic'] })
                      }
                      className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-[#102A43] focus:border-[#168B66] focus:ring-2 focus:ring-[#168B66]/20 focus:outline-none"
                    >
                      <option value="general">General inquiry</option>
                      <option value="garage-listing">Garage onboarding interest</option>
                      <option value="roadside-feedback">Roadside assistance feedback</option>
                      <option value="partnership">Fleet or regional partnership</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      value={draft.message}
                      onChange={(e) => setDraft({ ...draft, message: e.target.value })}
                      placeholder="Share your feedback or question about Garage Finder in Chandrapur…"
                      className="w-full rounded-xl border border-slate-300 bg-white p-4 text-sm text-[#102A43] placeholder:text-slate-400 focus:border-[#168B66] focus:ring-2 focus:ring-[#168B66]/20 focus:outline-none"
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#168B66] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0F6E50] disabled:opacity-70"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{submitting ? 'Sending…' : 'Send Inquiry'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
