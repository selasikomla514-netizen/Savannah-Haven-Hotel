import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { HotelMap } from '../components/HotelMap.tsx';
import { MountFade, Reveal, StaggerContainer, StaggerItem } from '../components/MotionPrimitives.tsx';
import {
  buildContactEnquiryWhatsAppMessage,
  buildTelUrl,
  buildWhatsAppUrl,
} from '../lib/whatsapp.ts';
import type { PublicBootstrapData } from '../types/hotel.ts';

interface ContactPageProps {
  data: PublicBootstrapData;
}

export function ContactPage({ data }: ContactPageProps) {
  const { settings, mapsApiKey } = data;
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedWhatsAppUrl, setSubmittedWhatsAppUrl] = useState<string | null>(null);
  const [submittedEmailUrl, setSubmittedEmailUrl] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !phone.trim() || !message.trim()) {
      setError('Please enter your Full Name, Phone Number, and Message.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          message: message.trim(),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || 'Could not save your enquiry. Please try again.');
        return;
      }

      const waMsg = buildContactEnquiryWhatsAppMessage({
        hotelName: settings.hotelName,
        fullName: fullName.trim(),
        phone: phone.trim(),
        message: message.trim(),
      });
      const waUrl = buildWhatsAppUrl(settings.whatsapp, waMsg);
      const emailUrl = `mailto:${settings.email}?subject=${encodeURIComponent(
        `Hotel Enquiry from ${fullName.trim()}`
      )}&body=${encodeURIComponent(waMsg)}`;

      setSubmittedWhatsAppUrl(waUrl);
      setSubmittedEmailUrl(emailUrl);

      // Prepare WhatsApp tab for guest to review and press Send
      const link = document.createElement('a');
      link.href = waUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();

      setFullName('');
      setPhone('');
      setMessage('');
    } catch {
      setError('Network error submitting your enquiry. Please contact us directly on WhatsApp or phone.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="bg-[#F8F5F0] border-b border-[#EAEAEA] py-14 md:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <MountFade y={14} duration={0.62}>
            <p className="text-xs font-ui font-semibold uppercase tracking-[0.2em] text-[#C9A45C] mb-2">
              Contact Us
            </p>
          </MountFade>
          <MountFade y={22} delay={0.1} duration={0.76}>
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-[#1A2B3C]">
              Get in Touch
            </h1>
          </MountFade>
          <MountFade y={16} delay={0.18} duration={0.7}>
            <p className="mt-3 text-base text-[#555555] max-w-2xl">
              Call, message us directly on WhatsApp, or send an enquiry below. Our reception desk in Tamale is ready to
              assist.
            </p>
          </MountFade>
        </div>
      </section>

      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Direct Contact Info */}
          <div className="lg:col-span-5 space-y-6">
            <Reveal>
              <h2 className="font-serif text-2xl font-bold text-[#1A2B3C]">Direct Hotel Contacts</h2>
            </Reveal>

            <StaggerContainer stagger={0.09} className="space-y-4">
              <StaggerItem>
                <div className="card-luxury p-5 border border-[#EAEAEA] rounded bg-[#F8F5F0]">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#555555]">Phone</div>
                  <a
                    href={buildTelUrl(settings.phone)}
                    className="mt-1.5 inline-flex items-center gap-2 text-lg font-semibold text-[#1A2B3C] hover:text-[#C9A45C] transition-colors duration-250 tabular-nums"
                  >
                    <Phone className="w-4 h-4 text-[#C9A45C]" />
                    <span>{settings.phone}</span>
                  </a>
                </div>
              </StaggerItem>

              <StaggerItem>
                <div className="card-luxury p-5 border border-[#EAEAEA] rounded bg-[#F8F5F0]">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#555555]">WhatsApp</div>
                  <a
                    href={buildWhatsAppUrl(
                      settings.whatsapp,
                      `Hello ${settings.hotelName}, I have a question regarding a stay.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-2 text-lg font-semibold text-[#1A2B3C] hover:text-[#C9A45C] transition-colors duration-250 tabular-nums"
                  >
                    <MessageCircle className="w-4 h-4 text-[#15803D]" />
                    <span>{settings.phone} — Chat on WhatsApp</span>
                  </a>
                </div>
              </StaggerItem>

              <StaggerItem>
                <div className="card-luxury p-5 border border-[#EAEAEA] rounded bg-[#F8F5F0]">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#555555]">Email Address</div>
                  <a
                    href={`mailto:${settings.email}`}
                    className="mt-1.5 inline-flex items-center gap-2 text-base font-medium text-[#1A2B3C] hover:text-[#C9A45C] transition-colors duration-250 break-all"
                  >
                    <Mail className="w-4 h-4 text-[#C9A45C] shrink-0" />
                    <span>{settings.email}</span>
                  </a>
                </div>
              </StaggerItem>

              <StaggerItem>
                <div className="card-luxury p-5 border border-[#EAEAEA] rounded bg-[#F8F5F0]">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#555555]">Location</div>
                  <div className="mt-1.5 inline-flex items-start gap-2 text-sm text-[#1A2B3C]">
                    <MapPin className="w-4 h-4 text-[#C9A45C] shrink-0 mt-0.5" />
                    <span>{settings.address}</span>
                  </div>
                </div>
              </StaggerItem>
            </StaggerContainer>
          </div>

          {/* Enquiry Form */}
          <Reveal delay={0.12} className="lg:col-span-7">
            <div className="border border-[#EAEAEA] rounded p-6 sm:p-8 bg-white">
              <h2 className="font-serif text-2xl font-bold text-[#1A2B3C]">Send an Enquiry</h2>
              <p className="mt-2 text-sm text-[#555555]">
                Complete the short form below to save your enquiry and open WhatsApp with your details ready to send.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                    Phone Number *
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +233 55 701 3291"
                    className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                    Message *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your preferred dates, room question, or airport pick-up request..."
                    className="w-full p-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
                    required
                  />
                </div>

                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-[#B91C1C]">{error}</div>
                )}

                {submittedWhatsAppUrl && (
                  <div className="p-4 bg-green-50 border border-green-200 rounded space-y-3 text-sm">
                    <div className="flex items-start gap-2 text-[#15803D]">
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Enquiry Saved &amp; WhatsApp Prepared</p>
                        <p className="text-[#555555] mt-0.5">
                          Please press Send in WhatsApp to start chatting with our team, or choose to compose an email
                          below.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <a
                        href={submittedWhatsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-luxury inline-flex items-center gap-2 px-4 py-2 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Open WhatsApp Message
                      </a>
                      {submittedEmailUrl && (
                        <a
                          href={submittedEmailUrl}
                          className="btn-luxury inline-flex items-center gap-2 px-4 py-2 border border-[#EAEAEA] bg-white text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded"
                        >
                          <Mail className="w-4 h-4" />
                          Compose Email Instead
                        </a>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-luxury px-6 py-3 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Submitting...' : 'Submit Enquiry & Open WhatsApp'}
                  </button>
                  <a
                    href={`mailto:${settings.email}`}
                    className="btn-luxury px-5 py-3 border border-[#EAEAEA] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#F8F5F0] inline-flex items-center gap-2"
                  >
                    <Mail className="w-4 h-4 text-[#C9A45C]" />
                    Email Us Directly
                  </a>
                </div>
              </form>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bg-[#F8F5F0] border-t border-[#EAEAEA] py-16">
        <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A2B3C] mb-6">Location &amp; Directions</h2>
          <HotelMap settings={settings} apiKey={mapsApiKey} />
        </Reveal>
      </section>
    </div>
  );
}
